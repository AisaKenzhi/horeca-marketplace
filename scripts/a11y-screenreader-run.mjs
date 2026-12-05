#!/usr/bin/env node
/**
 * A11Y-MANUAL-01 — local screen-reader harness orchestrator (Linux only).
 *
 * Prepares the local stack a real Orca screen reader needs, then runs the
 * e2e/a11y-screenreader.spec.ts pass in a real, headed Firefox through
 * playwright.a11y.config.ts:
 *
 *   1. an Xvfb display (default :99) so Firefox and Orca have a real X server;
 *   2. a user speech-dispatcher with a non-audio output module (speech is
 *      captured from the Orca debug log, so nothing needs to be audible; the
 *      dummy module's paplay playback is stubbed to return instantly — in a
 *      headless container that playback never ends and would block the speech
 *      queue for tens of seconds per announcement);
 *   3. Orca itself with a debug log, which is the utterance evidence;
 *   4. `npm run build` (if dist is missing) + the preview server via the
 *      Playwright webServer config.
 *
 * Prerequisites (Debian 13 package names): orca, xvfb, speech-dispatcher,
 * xdotool (real browser zoom is sent to the Firefox window through X),
 * at-spi2-core, plus a speech-dispatcher module that can initialize without a
 * real audio device. The script installs the no-op paplay stub itself, so a
 * working audio stack is not required.
 * `npx playwright install firefox` must have run once.
 *
 * This is manual evidence collected by an agent on synthetic demo data — not a
 * CI gate, not a hosted claim, and not a replacement for a pass listened
 * through by a real screen-reader user.
 *
 * Usage:
 *   node scripts/a11y-screenreader-run.mjs
 * Environment knobs: A11Y_DISPLAY (default :99), A11Y_STRICT=0 to keep going
 * when some optional pieces are missing (never skips the Orca requirement).
 */

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { dirname, join } from "node:path";

const DISPLAY = process.env.A11Y_DISPLAY ?? ":99";
const DISPLAY_NUMBER = DISPLAY.replace(":", "");
const X_SOCKET = `/tmp/.X11-unix/X${DISPLAY_NUMBER}`;
const UID = process.getuid?.() ?? 1000;
const XDG_RUNTIME_DIR = process.env.XDG_RUNTIME_DIR ?? `/run/user/${UID}`;
const DBUS_SESSION_BUS_ADDRESS =
  process.env.DBUS_SESSION_BUS_ADDRESS ??
  (existsSync(`${XDG_RUNTIME_DIR}/bus`) ? `unix:path=${XDG_RUNTIME_DIR}/bus` : undefined);
const SPEECHD_SOCKET = join(XDG_RUNTIME_DIR, "speech-dispatcher/speechd.sock");

// Runtime logs live outside Playwright's outputDir: Playwright wipes the
// output directory before a run, which would delete the Orca log the tests read.
const RUNTIME = "test-results/a11y-runtime";
const ARTIFACTS = "test-results/a11y";
const ORCA_LOG = join(RUNTIME, "orca-debug.log");
const ORCA_PREFS = join(RUNTIME, "orca-prefs");
const TRANSCRIPT_DIR = join(ARTIFACTS, "transcripts");
const SHOT_DIR = join(ARTIFACTS, "shots");

const children = new Set();

function fail(message) {
  console.error(`[a11y-run] ${message}`);
  process.exitCode = 1;
  cleanup();
}

function cleanup() {
  for (const child of children) {
    try {
      child.kill("SIGTERM");
    } catch {
      // Already gone.
    }
  }
}

function checkBinaries() {
  const missing = ["Xvfb", "orca", "speech-dispatcher", "spd-say", "xdotool"].filter(
    (name) => spawnSync("sh", ["-c", `command -v ${name}`]).status !== 0,
  );
  if (missing.length > 0) {
    fail(
      `missing required binaries: ${missing.join(", ")}. ` +
        "Install orca, xvfb, speech-dispatcher and xdotool (Debian 13 names).",
    );
  }
}

function startDetached(command, args, logFile, env, { detach = false } = {}) {
  mkdirSync(dirname(logFile), { recursive: true });
  const child = spawn(command, args, {
    detached: detach,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ...env },
  });
  const chunks = [];
  child.stdout.on("data", (chunk) => chunks.push(chunk));
  child.stderr.on("data", (chunk) => chunks.push(chunk));
  child.on("exit", () => {
    try {
      writeFileSync(logFile, Buffer.concat(chunks));
    } catch {
      // The log is best-effort diagnostics only.
    }
  });
  if (detach) child.unref();
  else children.add(child);
  return child;
}

/** Liveness probe: a stale X socket file has no listener behind it. */
function xDisplayAlive(display) {
  return new Promise((resolve) => {
    const number = display.replace(":", "");
    const socket = connect(`/tmp/.X11-unix/X${number}`);
    const done = (alive) => {
      socket.destroy();
      resolve(alive);
    };
    socket.on("connect", () => done(true));
    socket.on("error", () => done(false));
    setTimeout(() => done(false), 1_000);
  });
}

async function waitFor(predicate, timeoutMs, what) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  console.error(`[a11y-run] timed out waiting for ${what}`);
  return false;
}

async function ensureXvfb() {
  if (await xDisplayAlive(DISPLAY)) {
    console.log(`[a11y-run] reusing X display ${DISPLAY}`);
    return;
  }
  // A stale socket from a dead server would otherwise look like a display.
  if (existsSync(X_SOCKET)) {
    try {
      unlinkSync(X_SOCKET);
    } catch {
      // The socket belongs to another user; Xvfb will report the conflict.
    }
  }
  console.log(`[a11y-run] starting Xvfb on ${DISPLAY} (1440x900)`);
  startDetached(
    "Xvfb",
    [DISPLAY, "-screen", "0", "1440x900x24", "-nolisten", "tcp"],
    join(RUNTIME, "xvfb.log"),
    {},
    { detach: true },
  );
  const alive = await waitFor(() => xDisplayAlive(DISPLAY), 10_000, `display ${DISPLAY}`);
  if (!alive) fail(`Xvfb did not start on ${DISPLAY}`);
}

async function ensureSpeechDispatcher() {
  /**
   * speech-dispatcher's sd_dummy output module plays a .wav through paplay for
   * every utterance. In a headless container that playback stream never ends,
   * so each announcement blocks the module until its internal timeout and
   * Orca's speech queue falls behind by whole focus steps (a stuck module can
   * even take the daemon down mid-run). The evidence is Orca's own
   * "SPEECH OUTPUT" log lines, not audio, so paplay is replaced with an
   * instant no-op for the duration of the run.
   *
   * The orchestrator always starts its own daemon instead of reusing one, so
   * the run never depends on whatever state a previous run or an interactive
   * session left behind.
   */
  const stubDir = join(RUNTIME, "speechd-stub-bin");
  mkdirSync(stubDir, { recursive: true });
  writeFileSync(join(stubDir, "paplay"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  const speechdEnv = {
    ...process.env,
    XDG_RUNTIME_DIR,
    PATH: `${stubDir}:${process.env.PATH ?? ""}`,
  };
  const speak = () =>
    spawnSync("spd-say", ["-w", "a11y harness check"], {
      env: speechdEnv,
      timeout: 10_000,
    });
  // Anchored patterns only, so a pattern can never match this orchestrator's
  // own command line (a self-match would kill the orchestrator itself).
  const speechdRunning = () =>
    spawnSync("pgrep", ["-f", "^/usr/bin/speech-dispatcher"]).status === 0 ||
    spawnSync("pgrep", ["-f", "^/usr/lib/speech-dispatcher-modules/"]).status === 0;
  spawnSync("pkill", ["-f", "^/usr/bin/speech-dispatcher"]);
  spawnSync("pkill", ["-f", "^/usr/lib/speech-dispatcher-modules/"]);
  await waitFor(() => !speechdRunning(), 5_000, "the previous speech-dispatcher to stop");
  if (speechdRunning()) {
    spawnSync("pkill", ["-9", "-f", "^/usr/bin/speech-dispatcher"]);
    spawnSync("pkill", ["-9", "-f", "^/usr/lib/speech-dispatcher-modules/"]);
    await waitFor(
      () => !speechdRunning(),
      5_000,
      "the previous speech-dispatcher to die",
    );
  }
  try {
    unlinkSync(SPEECHD_SOCKET);
  } catch {
    // No socket file; nothing to clean up.
  }
  console.log("[a11y-run] starting speech-dispatcher (dummy module, stubbed playback)");
  startDetached(
    "speech-dispatcher",
    ["--run-daemon"],
    join(RUNTIME, "speechd.log"),
    speechdEnv,
  );
  await waitFor(
    () => existsSync(SPEECHD_SOCKET),
    10_000,
    `speech-dispatcher socket ${SPEECHD_SOCKET}`,
  );
  const say = speak();
  if (say.status !== 0) {
    fail(
      "spd-say could not speak even with the no-op playback stub: " +
        "speech-dispatcher has no loadable output module. Install the dummy " +
        "module or another module that works without a real audio device.",
    );
  }
}

async function startOrca() {
  mkdirSync(ORCA_PREFS, { recursive: true });
  console.log(`[a11y-run] starting Orca with the debug log at ${ORCA_LOG}`);
  const env = {
    DISPLAY,
    XDG_RUNTIME_DIR,
    NO_AT_BRIDGE: "0",
    ...(DBUS_SESSION_BUS_ADDRESS ? { DBUS_SESSION_BUS_ADDRESS } : {}),
  };
  startDetached(
    "orca",
    [
      "--replace",
      // Braille generation is the bulk of Orca's per-focus work and is not
      // part of this evidence pass; disabling it keeps speech responsive.
      "--disable",
      "braille",
      "--disable",
      "braille-monitor",
      "--debug-file",
      ORCA_LOG,
      "-u",
      ORCA_PREFS,
    ],
    join(RUNTIME, "orca.log"),
    env,
  );
  const ready = await waitFor(
    () => {
      try {
        return readFileSync(ORCA_LOG, "utf8").includes("Screen reader on.");
      } catch {
        return false;
      }
    },
    20_000,
    "the Orca startup announcement",
  );
  if (!ready) fail("Orca did not start; see test-results/a11y-runtime/orca.log");
}

function ensureBuild() {
  if (existsSync("dist/index.html")) return;
  console.log("[a11y-run] dist is missing; running npm run build");
  const build = spawnSync("npm", ["run", "build"], { stdio: "inherit" });
  if (build.status !== 0) fail("npm run build failed");
}

async function main() {
  checkBinaries();
  if (process.exitCode) return;
  mkdirSync(TRANSCRIPT_DIR, { recursive: true });
  mkdirSync(SHOT_DIR, { recursive: true });
  mkdirSync(ARTIFACTS, { recursive: true });
  mkdirSync(RUNTIME, { recursive: true });

  await ensureXvfb();
  await ensureSpeechDispatcher();
  await startOrca();
  ensureBuild();
  if (process.exitCode) return;

  console.log("[a11y-run] running the screen-reader pass (real Firefox + Orca)");
  const run = spawnSync(
    "npx",
    [
      "playwright",
      "test",
      "-c",
      "playwright.a11y.config.ts",
      "--project=sr-firefox",
      "e2e/a11y-screenreader.spec.ts",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        DISPLAY,
        XDG_RUNTIME_DIR,
        NO_AT_BRIDGE: "0",
        ...(DBUS_SESSION_BUS_ADDRESS ? { DBUS_SESSION_BUS_ADDRESS } : {}),
        A11Y_SCREEN_READER: "1",
        A11Y_ORCA_LOG: ORCA_LOG,
        A11Y_TRANSCRIPT_DIR: TRANSCRIPT_DIR,
        A11Y_SHOT_DIR: SHOT_DIR,
      },
    },
  );
  if (run.status === 0) {
    console.log(
      `[a11y-run] pass green. Utterance transcripts: ${TRANSCRIPT_DIR}; ` +
        `screenshots: ${SHOT_DIR}; raw Orca log: ${ORCA_LOG}`,
    );
  }
  process.exitCode = run.status ?? 1;
  cleanup();
  // Orca and speech-dispatcher can ignore SIGTERM and keep the orchestrator's
  // event loop alive; the run is already over, so exit explicitly.
  process.exit(process.exitCode);
}

process.on("SIGINT", () => {
  cleanup();
  process.exit(130);
});

await main();
