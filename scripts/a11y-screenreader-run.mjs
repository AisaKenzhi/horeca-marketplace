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
 *   4. a fresh demo build of the current checkout into a dedicated directory
 *      (Supabase env stripped, `e2e:ci` dist never reused) + the preview
 *      server through the Playwright webServer config.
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

// Runtime logs live outside Playwright's outputDir: Playwright wipes the
// output directory before a run, which would delete the Orca log the tests read.
const RUNTIME = "test-results/a11y-runtime";
const ARTIFACTS = "test-results/a11y";
const ORCA_LOG = join(RUNTIME, "orca-debug.log");
const ORCA_PREFS = join(RUNTIME, "orca-prefs");
const TRANSCRIPT_DIR = join(ARTIFACTS, "transcripts");
const SHOT_DIR = join(ARTIFACTS, "shots");
// The harness daemon listens here, never on the desktop session's socket.
const SPEECHD_SOCKET_DIR = join(RUNTIME, "speechd-socket");
const SPEECHD_PRIVATE_SOCKET = join(SPEECHD_SOCKET_DIR, "speechd.sock");
// A dedicated preview bundle+port, so an e2e:ci build on the default dist/
// and port 4173 can never be mistaken for the screen-reader evidence build.
const A11Y_DIST = join(RUNTIME, "dist");
const A11Y_PORT = 4180;
const BUILD_MANIFEST = join(RUNTIME, "build-manifest.json");

const children = new Set();

function fail(message) {
  console.error(`[a11y-run] ${message}`);
  process.exitCode = 1;
  cleanup();
}

function cleanup() {
  const pids = [...children]
    .map((child) => child.pid)
    .filter((pid) => typeof pid === "number");
  for (const child of children) {
    try {
      child.kill("SIGTERM");
    } catch {
      // Already gone.
    }
  }
  if (pids.length === 0) return;
  // speech-dispatcher can ignore SIGTERM. Give the children a moment to take
  // their own submodules down, then force-kill by PID — never by a pattern
  // that could match a desktop session's speech stack — so nothing this run
  // started survives to hold the private socket.
  spawnSync("sleep", ["1"]);
  for (const pid of pids) {
    try {
      process.kill(pid, 0);
      process.kill(pid, "SIGKILL");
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
   * The daemon is started on a **private unix socket** inside the runtime
   * directory, and Orca plus the probe are pointed at it through
   * SPEECHD_SOCKET. A desktop Speech Dispatcher session (different socket) is
   * never killed, replaced or restored: the only daemon this function may stop
   * is a previous harness run's own daemon, recognized by the private socket
   * path in its command line.
   */
  const stubDir = join(RUNTIME, "speechd-stub-bin");
  mkdirSync(stubDir, { recursive: true });
  writeFileSync(join(stubDir, "paplay"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  const socketDir = SPEECHD_SOCKET_DIR;
  mkdirSync(socketDir, { recursive: true });
  const socketPath = SPEECHD_PRIVATE_SOCKET;
  const speechdEnv = {
    ...process.env,
    XDG_RUNTIME_DIR,
    PATH: `${stubDir}:${process.env.PATH ?? ""}`,
    // Clients (spd-say, python-speech-dispatcher/Orca) select the socket via
    // SPEECHD_ADDRESS ("unix_socket:<path>"); SPEECHD_SOCKET is the old,
    // deprecated spelling kept for older clients.
    SPEECHD_ADDRESS: `unix_socket:${socketPath}`,
    SPEECHD_SOCKET: socketPath,
  };
  // Anchored and scoped to the private socket path, so the pattern can never
  // match a desktop daemon, one of its modules, or this orchestrator itself.
  const ownDaemonPattern = `^([^ ]*/)?speech-dispatcher .*${socketDir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`;
  const ownDaemonPids = () => {
    const list = spawnSync("pgrep", ["-f", ownDaemonPattern]);
    if (list.status !== 0) return [];
    return list.stdout
      .toString()
      .split("\n")
      .map((line) => parseInt(line, 10))
      .filter((pid) => Number.isFinite(pid));
  };
  const stale = ownDaemonPids();
  for (const pid of stale) {
    console.log(`[a11y-run] stopping a previous harness speech-dispatcher (pid ${pid})`);
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      // Already gone.
    }
  }
  if (stale.length > 0) {
    await waitFor(
      () => ownDaemonPids().length === 0,
      5_000,
      "the stale harness daemon to stop",
    );
    for (const pid of ownDaemonPids()) {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // Already gone.
      }
    }
  }
  // A dead daemon leaves its socket file behind; a live desktop daemon never
  // listens here, so the private path is always safe to reset.
  try {
    unlinkSync(socketPath);
  } catch {
    // No socket file; nothing to clean up.
  }
  console.log(
    "[a11y-run] starting a private speech-dispatcher " +
      "(dummy module, stubbed playback, private socket)",
  );
  // --run-single keeps the daemon in the foreground as a tracked child, so
  // cleanup() can stop it by PID instead of matching strangers by pattern.
  startDetached(
    "speech-dispatcher",
    [
      "--run-single",
      "--communication-method",
      "unix_socket",
      "--socket-path",
      socketPath,
    ],
    join(RUNTIME, "speechd.log"),
    speechdEnv,
  );
  await waitFor(
    () => existsSync(socketPath),
    10_000,
    `speech-dispatcher socket ${socketPath}`,
  );
  const say = spawnSync("spd-say", ["-w", "a11y harness check"], {
    env: speechdEnv,
    timeout: 10_000,
  });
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
    // Orca must speak through the harness daemon (stubbed playback), not a
    // desktop session's speech stack.
    SPEECHD_ADDRESS: `unix_socket:${SPEECHD_PRIVATE_SOCKET}`,
    SPEECHD_SOCKET: SPEECHD_PRIVATE_SOCKET,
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
  /**
   * The evidence must come from a bundle built from the current checkout in
   * demo mode. `npm run e2e:ci` writes a Supabase-enabled bundle to the
   * default dist/ (and /admin renders differently there), so this pass always
   * rebuilds into its own directory. Vite also loads .env/.env.local in every
   * mode, so the dedicated vite.a11y.config.ts points envDir at an empty
   * directory: a local Supabase setup in .env.local can never turn the
   * evidence build into an account build. What was built is recorded for the
   * transcripts.
   */
  const demoEnv = { ...process.env };
  for (const key of Object.keys(demoEnv)) {
    if (/^VITE_SUPABASE_/i.test(key)) delete demoEnv[key];
  }
  // The screen-reader pass exercises every persona, so this evidence build is
  // the explicit opt-in that shows the persona switcher (BRAND-CLEAN-01).
  demoEnv.VITE_ENABLE_DEMO_TOOLS = "true";
  const emptyEnvDir = join(RUNTIME, "env");
  mkdirSync(emptyEnvDir, { recursive: true });
  console.log(
    `[a11y-run] building the demo bundle into ${A11Y_DIST} (fresh, no env files)`,
  );
  const build = spawnSync(
    "npm",
    [
      "run",
      "build",
      "--",
      "--config",
      "vite.a11y.config.ts",
      "--outDir",
      A11Y_DIST,
      "--emptyOutDir",
    ],
    { stdio: "inherit", env: demoEnv },
  );
  if (build.status !== 0) fail("npm run build failed");
  // Heuristic guard in addition to the behavioral /admin assertion: a bundle
  // that baked in a Supabase endpoint is not a demo build.
  const leaked = spawnSync("grep", [
    "-rlE",
    "--include=*.js",
    "supabase\\.co|127\\.0\\.0\\.1:54321",
    join(A11Y_DIST, "assets"),
  ]);
  if (leaked.status === 0) {
    fail(
      "the evidence build contains a Supabase endpoint; it is not a demo build: " +
        leaked.stdout.toString().trim(),
    );
  }
  const revision = spawnSync("git", ["rev-parse", "HEAD"]);
  const dirty = spawnSync("git", ["status", "--porcelain", "-uno"]);
  const manifest = {
    revision: revision.status === 0 ? revision.stdout.toString().trim() : "unknown",
    // A dirty tree means the evidence may not match the recorded revision.
    workingTree:
      dirty.status === 0 && dirty.stdout.toString().trim() === "" ? "clean" : "dirty",
    buildMode: "demo (no env files, VITE_SUPABASE_* stripped)",
    outDir: A11Y_DIST,
    envDir: emptyEnvDir,
    port: A11Y_PORT,
  };
  writeFileSync(BUILD_MANIFEST, JSON.stringify(manifest, null, 2));
  if (manifest.workingTree === "dirty") {
    console.error(
      "[a11y-run] warning: the working tree is dirty; the recorded revision " +
        "does not fully describe the tested build",
    );
  }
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
        SPEECHD_ADDRESS: `unix_socket:${SPEECHD_PRIVATE_SOCKET}`,
        SPEECHD_SOCKET: SPEECHD_PRIVATE_SOCKET,
        ...(DBUS_SESSION_BUS_ADDRESS ? { DBUS_SESSION_BUS_ADDRESS } : {}),
        A11Y_SCREEN_READER: "1",
        A11Y_ORCA_LOG: ORCA_LOG,
        A11Y_TRANSCRIPT_DIR: TRANSCRIPT_DIR,
        A11Y_SHOT_DIR: SHOT_DIR,
        A11Y_BUILD_MANIFEST: BUILD_MANIFEST,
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
