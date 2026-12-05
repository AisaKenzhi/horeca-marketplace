import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * A11Y-MANUAL-01 — local screen-reader pass over the four design surfaces.
 *
 * Runs a real, headed Firefox on the local Xvfb display with a real Orca
 * screen reader attached through AT-SPI, and asserts on what Orca actually
 * says, parsed from its debug log ("SPEECH OUTPUT" lines). Every step is
 * driven through the keyboard only; the 200% check uses the real browser zoom,
 * not a viewport proxy.
 *
 * This is manual evidence collected by an agent, not a CI gate: it needs the
 * local stack started by scripts/a11y-screenreader-run.mjs (Xvfb,
 * speech-dispatcher with a non-audio module, Orca). It complements — and never
 * replaces — the automated axe gate in accessibility.spec.ts, and it is not a
 * substitute for a pass listened through by a real screen-reader user.
 *
 * Surfaces (design spec "one product, four surfaces"): public site, buyer
 * workspace, supplier workspace, platform admin panel. Synthetic demo data
 * only; nothing is sent anywhere.
 */

const ENABLED = process.env.A11Y_SCREEN_READER === "1";
const ORCA_LOG = process.env.A11Y_ORCA_LOG ?? "";
const TRANSCRIPT_DIR = process.env.A11Y_TRANSCRIPT_DIR ?? "test-results/a11y/transcripts";
const SHOT_DIR = process.env.A11Y_SHOT_DIR ?? "test-results/a11y/shots";

/** Which checkout and build mode the evidence was collected against. */
function readBuildInfo() {
  const manifestPath = process.env.A11Y_BUILD_MANIFEST;
  if (!manifestPath) {
    return { revision: "unrecorded", workingTree: "unrecorded", buildMode: "unrecorded" };
  }
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<
      string,
      unknown
    >;
    return {
      revision: typeof manifest.revision === "string" ? manifest.revision : "unrecorded",
      workingTree:
        typeof manifest.workingTree === "string" ? manifest.workingTree : "unrecorded",
      buildMode:
        typeof manifest.buildMode === "string" ? manifest.buildMode : "unrecorded",
    };
  } catch {
    return { revision: "unrecorded", workingTree: "unrecorded", buildMode: "unrecorded" };
  }
}
const BUILD_INFO = readBuildInfo();

test.skip(!ENABLED, "set A11Y_SCREEN_READER=1 via scripts/a11y-screenreader-run.mjs");
test.skip(ENABLED && !ORCA_LOG, "A11Y_ORCA_LOG must point at the Orca debug log");

/** A single focused/announced step of the keyboard walk. */
interface FocusStep {
  key: string;
  utterances: string[];
  tag: string;
  role: string | null;
  type: string | null;
  name: string;
  url: string;
  /** Whether the control had to be focused a second time to hear it. */
  refocused?: boolean;
}

/** One recorded surface pass, written to the transcript directory as evidence. */
interface SurfaceTranscript {
  surface: string;
  url: string;
  /** The checkout and build mode this evidence was collected against (filled in by writeTranscript). */
  build?: {
    revision: string;
    workingTree: string;
    buildMode: string;
  };
  loadAnnouncement: string;
  landmarks: number;
  headings: number;
  steps: FocusStep[];
  activations: Array<{ action: string; utterances: string[] }>;
  zoom: {
    level: "100%" | "200%";
    innerWidth: number;
    scrollWidth: number;
    clientWidth: number;
    horizontalOverflow: number;
    shot: string;
  }[];
  shots: string[];
}

/**
 * Reader for the Orca debug log. Utterances are the exact strings Orca sends
 * to the speech synthesizer, so they are the screen-reader evidence.
 */
class OrcaSpeech {
  private cursor = 0;

  constructor() {
    // Start at the current end of the log: everything before belongs to
    // earlier tests, whose utterances must not leak into this transcript.
    this.lines();
  }

  lines(): string[] {
    const text = readFileSync(ORCA_LOG, "utf8");
    const all = text.split("\n");
    const fresh = all.slice(this.cursor);
    this.cursor = all.length;
    return fresh;
  }

  utterances(): string[] {
    const found: string[] = [];
    for (const line of this.lines()) {
      // Complete lines end with a metadata object ('... {'...}); Orca
      // truncates very long utterances (a textarea's whole value, for
      // example) at the log line limit, so those lines end mid-text.
      const match = /SPEECH OUTPUT: '(.*)$/.exec(line);
      if (!match) continue;
      let text = match[1] ?? "";
      const meta = text.lastIndexOf("' {");
      if (meta >= 0) text = text.slice(0, meta);
      if (text.length > 0) found.push(text);
    }
    return found;
  }

  /**
   * Reads utterances until the predicate holds over everything collected so
   * far, then waits for 300ms of quiet so the whole announcement lands. Orca
   * lags behind fast Tab presses by seconds, so callers pass a predicate about
   * the specific focused object instead of trusting the first utterance.
   */
  async collect(
    predicate: (utterances: string[]) => boolean,
    timeoutMs: number,
  ): Promise<string[]> {
    const collected: string[] = [];
    const deadline = Date.now() + timeoutMs;
    let quietSince: number | null = null;
    for (;;) {
      const fresh = this.utterances();
      if (fresh.length > 0) {
        collected.push(...fresh);
        quietSince = null;
      }
      if (predicate(collected)) {
        if (quietSince === null) quietSince = Date.now();
        if (Date.now() - quietSince >= 300) return collected;
      }
      if (Date.now() >= deadline) return collected;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  /** Collects everything spoken during an action (activation evidence). */
  async during(action: () => Promise<void>, timeoutMs = 4_000): Promise<string[]> {
    await action();
    return this.forDuration(timeoutMs);
  }

  /** Collects utterances for a fixed window, regardless of content. */
  async forDuration(timeoutMs: number): Promise<string[]> {
    const collected: string[] = [];
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      collected.push(...this.utterances());
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return collected;
  }

  /**
   * Collects utterances until Orca has been quiet for `quietMs` (or `maxMs`
   * passed). Orca's speech queue runs seconds behind fast Tab presses, so the
   * walk is validated against the whole drained sequence instead of a fixed
   * per-step window.
   */
  async drain(quietMs: number, maxMs: number, minMs = 0): Promise<string[]> {
    const collected: string[] = [];
    const started = Date.now();
    const deadline = started + maxMs;
    let quietSince = started;
    while (Date.now() < deadline) {
      const fresh = this.utterances();
      if (fresh.length > 0) {
        collected.push(...fresh);
        quietSince = Date.now();
      }
      const quietEnough =
        Date.now() - started >= minMs && Date.now() - quietSince >= quietMs;
      if (quietEnough) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return collected;
  }
}

const INTERACTIVE_TAGS = new Set(["a", "button", "input", "select", "textarea"]);

/** The role word Orca speaks for a focused control. */
function roleWord(step: FocusStep): RegExp | null {
  switch (step.tag) {
    case "a":
      return /link/i;
    case "button":
      return /button/i;
    case "select":
      return /combo ?box|list ?box|list/i;
    case "textarea":
      return /entry|edit|text/i;
    case "input":
      switch (step.type) {
        case "checkbox":
          return /check ?box/i;
        case "radio":
          return /radio/i;
        case "button":
        case "submit":
        case "reset":
          return /button/i;
        case "number":
          return /spin ?button/i;
        default:
          return /entry|edit|text/i;
      }
    default:
      return null;
  }
}

/**
 * Lower-case, punctuation-free form used on both sides of the announcement
 * comparison: Orca and the DOM can differ in dots, commas and quotes, and
 * comparing raw strings would produce false defects (for example the brand
 * name "horeca. ЗАКУПКИ…").
 */
function normalizeSpeech(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,;:!?…"'«»()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Word tokens split on letter/digit boundaries: "Корзина18" and "Корзина · 18"
 * become the same ["корзина", "18"], and "закупкидля" still yields a match on
 * the other words of the same name.
 */
function tokenize(text: string): string[] {
  return normalizeSpeech(text).match(/[a-zа-яё]+|\d+/g) ?? [];
}

function distinctiveTokens(name: string): string[] {
  const words = tokenize(name);
  const distinctive = words.filter((word) => word.length >= 3);
  return distinctive.length > 0 ? distinctive : words;
}

function speech(): OrcaSpeech {
  return new OrcaSpeech();
}

function focusInfo(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return null;
    const ids = (el.getAttribute("aria-labelledby") ?? "").split(/\s+/).filter(Boolean);
    const labelledBy = ids
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ")
      .trim();
    const labels =
      "labels" in el
        ? (el as unknown as { labels?: NodeListOf<HTMLElement> }).labels
        : undefined;
    // The accessible name of a wrapped-label control is the label's text
    // WITHOUT the control's own value/content (accname excludes it), so the
    // control is removed from a clone before reading the text.
    let labelName = "";
    const label = labels?.[0];
    if (label) {
      const clone = label.cloneNode(true) as HTMLElement;
      clone.querySelectorAll("input, textarea, select, button").forEach((node) => {
        node.remove();
      });
      labelName = (clone.textContent ?? "").replace(/\s+/g, " ").trim();
    }
    const name =
      (el.getAttribute("aria-label") ?? "") ||
      labelledBy ||
      labelName ||
      (el.getAttribute("title") ?? "") ||
      (el.textContent ?? "").trim();
    return {
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute("role"),
      type: el.getAttribute("type"),
      name: (name ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
      url: location.pathname,
    };
  });
}

/**
 * One keyboard step. Orca lags behind the focus change by seconds, so after
 * the Tab the step waits for the utterance that actually names the element now
 * in focus (its distinctive name tokens plus its role word). The collected
 * utterances may also contain the tail of the previous announcement — that is
 * speech evidence too, not an error.
 */
async function tabStep(page: Page, orca: OrcaSpeech): Promise<FocusStep> {
  await page.keyboard.press("Tab");
  const info = await focusInfo(page);
  const step: FocusStep = {
    key: "Tab",
    utterances: [],
    refocused: false,
    tag: info?.tag ?? "none",
    role: info?.role ?? null,
    type: info?.type ?? null,
    name: info?.name ?? "",
    url: info?.url ?? "",
  };
  const tokens = distinctiveTokens(step.name);
  const role = roleWord(step);
  const announced = (lines: string[]): boolean => {
    const text = lines.join(" ");
    const words = new Set(tokenize(text));
    const nameMatches = tokens.length === 0 || tokens.some((token) => words.has(token));
    const roleMatches = role === null || role.test(text);
    return nameMatches && roleMatches;
  };
  // A screen-reader user presses Tab and listens before pressing it again, so
  // the walk waits for THIS control's announcement (name + role) before the
  // next key. That keeps every step's evidence attached to its own control
  // and bounds announcement lag to the step that caused it.
  step.utterances = await orca.collect(announced, 4_000);
  // In this headless Firefox/AT-SPI setup a focus event is occasionally
  // dropped entirely. A user who hears nothing presses Shift+Tab then Tab to
  // hear the control again, so the harness does exactly that once before
  // treating silence as a defect. If Shift+Tab runs off the start of the page
  // into the browser chrome (focus falls back to <body>), the walk simply
  // returns forward and keeps the original silence.
  if (
    !announced(step.utterances) &&
    INTERACTIVE_TAGS.has(step.tag) &&
    step.name.length > 0
  ) {
    await page.keyboard.press("Shift+Tab");
    const back = await focusInfo(page);
    await page.keyboard.press("Tab");
    const again = await focusInfo(page);
    const leftThePage = back === null || back.tag === "body" || back.tag === "html";
    if (
      !leftThePage &&
      again?.name === step.name &&
      again?.tag === step.tag &&
      again?.type === step.type
    ) {
      step.refocused = true;
      step.utterances = [...step.utterances, ...(await orca.collect(announced, 6_000))];
    }
  }
  return step;
}

/** Tab until focus lands on the element whose accessible name matches. */
async function tabUntil(
  page: Page,
  orca: OrcaSpeech,
  match: RegExp,
  maxSteps: number,
): Promise<FocusStep[]> {
  const steps: FocusStep[] = [];
  for (let i = 0; i < maxSteps; i += 1) {
    const step = await tabStep(page, orca);
    steps.push(step);
    if (match.test(step.name)) break;
  }
  const last = steps[steps.length - 1];
  expect(
    last ? match.test(last.name) : false,
    `keyboard walk must reach ${match} (last: ${JSON.stringify(last)})`,
  ).toBe(true);
  return steps;
}

/**
 * The naming check for a keyboard walk: every interactive control reached by
 * Tab must be announced by Orca with its accessible name and role. An unnamed
 * control is announced as a bare role word — exactly the defect class this
 * pass hunts.
 *
 * Each step waits for its own announcement before the next Tab (see tabStep),
 * and the evidence is checked per control. In this headless Firefox/AT-SPI
 * setup a focus event is occasionally delivered only when the next key
 * arrives, so a control's announcement may be queued in one of the two
 * following steps' captures; the last control's may still be in the queue when
 * the walk ends, hence the trailing drain. A control that Orca never announces
 * still fails — the look-ahead only tolerates delivery lag, not silence.
 */
async function expectWalkAnnounced(orca: OrcaSpeech, steps: FocusStep[]): Promise<void> {
  const tail = await orca.drain(1_500, 15_000, 500);
  const failures: string[] = [];
  for (const [index, step] of steps.entries()) {
    if (!INTERACTIVE_TAGS.has(step.tag)) continue;
    if (step.name.length === 0) {
      failures.push(
        `${step.tag} reached by Tab at ${step.url} must have an accessible name (got "")`,
      );
      continue;
    }
    // Orca echoes the key itself ("tab") before the focused object; that echo
    // is not a name.
    const window = [
      ...steps.slice(index, index + 3).flatMap((s) => s.utterances),
      ...tail,
    ];
    const spoken = normalizeSpeech(window.join(" ").replace(/\b(shift\s+)?tab\b/gi, " "));
    const heard = spoken.length > 0 ? spoken : "nothing";
    const role = roleWord(step);
    const probeTokens = distinctiveTokens(step.name);
    const spokenWords = new Set(tokenize(spoken));
    const nameOk = probeTokens.some((token) => spokenWords.has(token));
    const roleOk = role === null || role.test(spoken);
    if (!(spoken.length > 0 && nameOk && roleOk)) {
      failures.push(
        `Orca must announce "${step.name}" for the focused ${step.tag} at step ${index}` +
          (role ? " with its role" : "") +
          ` (heard: "${heard}")`,
      );
    }
  }
  if (failures.length > 0) {
    expect(failures, failures.join("\n")).toEqual([]);
  }
}

/**
 * Keyboard-only focus reset for walks that start after a mid-page control (the
 * demo persona select): Shift+Tab backwards to the page's skip link, the first
 * focusable element. Without it a forward walk runs off the end of the page
 * into the browser chrome, where Orca speaks browser UI instead of the app.
 */
async function toDocumentStart(page: Page): Promise<void> {
  const atSkipLink = () =>
    page.evaluate(() => document.activeElement?.classList.contains("skip-link") ?? false);
  for (let i = 0; i < 40 && !(await atSkipLink()); i += 1) {
    await page.keyboard.press("Shift+Tab");
    await page.waitForTimeout(80);
  }
  expect(
    await atSkipLink(),
    "Shift+Tab must reach the skip link (the first focusable element)",
  ).toBe(true);
  // The backward walk's last announcement (the skip link itself) is left in
  // the queue on purpose: the first forward step captures it and checks it as
  // the skip link's own announcement.
}

/**
 * Client-side navigation that keeps the in-memory demo persona and state.
 */
async function spaNavigate(page: Page, path: string): Promise<void> {
  await page.evaluate((nextPath) => {
    const current = (window.history.state ?? {}) as { idx?: number };
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", nextPath);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
  await page.waitForTimeout(400);
}

/**
 * Full page load with the structural announcement Orca makes when a document
 * finishes loading (landmarks, headings, links). SPA route changes do not
 * produce it, so surfaces that keep the in-memory persona use spaNavigate and
 * the structure evidence from their last real load.
 */
async function loadPage(page: Page, orca: OrcaSpeech, url: string) {
  await page.goto(url);
  await page.waitForTimeout(600);
  const spoken = await orca.collect(
    (utterances) => utterances.some((u) => /Page has/.test(u)),
    10_000,
  );
  const summary = spoken.find((u) => /Page has/.test(u)) ?? "";
  const match = /Page has (\d+) landmarks?, (\d+) headings?/.exec(summary);
  return {
    summary,
    landmarks: match ? Number(match[1]) : 0,
    headings: match ? Number(match[2]) : 0,
  };
}

/**
 * Real 200% zoom via the browser zoom control, asserting the equivalent CSS
 * viewport shrank (proving the zoom actually applied) and that no horizontal
 * overflow appears. Screenshots go to the evidence directory.
 */
async function zoomPass(
  page: Page,
  surface: string,
  stage: string,
): Promise<SurfaceTranscript["zoom"][number]> {
  const shot = `${SHOT_DIR}/${surface}-${stage}-200.png`;
  // Playwright's keyboard API targets the page content, so Firefox's browser
  // zoom shortcut never fires. Send the real shortcut to the browser window
  // through X instead (the harness runs on Xvfb), and step until the CSS
  // viewport halves: 1440px at 200% is 720px.
  await page.evaluate(() => window.scrollTo(0, 0));
  const before = await page.evaluate(() => window.innerWidth);
  for (let i = 0; i < 16; i += 1) {
    const width = await page.evaluate(() => window.innerWidth);
    if (width <= 730) break;
    const zoomed = await pressBrowserKey(page, "ctrl+plus");
    if (!zoomed) break;
  }
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  await page.screenshot({ path: shot });
  await pressBrowserKey(page, "ctrl+0");
  await page.waitForTimeout(400);
  const reset = await page.evaluate(() => window.innerWidth);
  expect(
    reset,
    `Ctrl+0 must restore 100% zoom (width went ${before} → ${metrics.innerWidth} → ${reset})`,
  ).toBeGreaterThan(1300);
  return {
    level: "200%",
    innerWidth: metrics.innerWidth,
    scrollWidth: metrics.scrollWidth,
    clientWidth: metrics.clientWidth,
    horizontalOverflow: metrics.scrollWidth - metrics.clientWidth,
    shot: join(SHOT_DIR, `${surface}-${stage}-200.png`),
  };
}

/**
 * Candidate Playwright Firefox window ids on the X display. There can be more
 * than one top-level window, so the caller tries them until the shortcut
 * actually changes the page's zoom.
 */
function browserWindowIds(): string[] {
  for (const name of ["Nightly", "Firefox"]) {
    try {
      const found = execFileSync("xdotool", ["search", "--onlyvisible", "--name", name], {
        stdio: ["ignore", "pipe", "ignore"],
      });
      const ids = found
        .toString()
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      if (ids.length > 0) return ids;
    } catch {
      // Try the next window title.
    }
  }
  throw new Error(
    "no Firefox window on DISPLAY — the screen-reader harness needs Xvfb and xdotool",
  );
}

/**
 * Sends a browser-chrome key (not a page-content key) via X, trying each
 * Firefox window until one reacts. Returns whether the page's inner width
 * changed, which is the observable proof the zoom shortcut fired.
 */
async function pressBrowserKey(page: Page, key: string): Promise<boolean> {
  const before = await page.evaluate(() => window.innerWidth);
  for (const id of browserWindowIds()) {
    execFileSync("xdotool", ["key", "--window", id, "--clearmodifiers", key], {
      stdio: ["ignore", "ignore", "ignore"],
    });
    await page.waitForTimeout(250);
    const after = await page.evaluate(() => window.innerWidth);
    if (after !== before) return true;
  }
  return false;
}

function writeTranscript(transcript: SurfaceTranscript): void {
  mkdirSync(TRANSCRIPT_DIR, { recursive: true });
  writeFileSync(
    join(TRANSCRIPT_DIR, `${transcript.surface}.json`),
    JSON.stringify({ ...transcript, build: BUILD_INFO }, null, 2),
  );
}

function shotPath(surface: string, stage: string): string {
  return `${SHOT_DIR}/${surface}-${stage}.png`;
}

test.beforeAll(() => {
  mkdirSync(TRANSCRIPT_DIR, { recursive: true });
  mkdirSync(SHOT_DIR, { recursive: true });
});

test("public site: structure, focus walk and keyboard activation at 200% zoom", async ({
  page,
}) => {
  const orca = speech();
  const loaded = await loadPage(page, orca, "/");

  // Walk by the DOM accessible name (not by the announcement, which can lag
  // behind the key press in this setup) so the walk always ends on the
  // Каталог nav link.
  const steps = await tabUntil(page, orca, /^Каталог$/, 20);
  await expectWalkAnnounced(orca, steps);

  // Activation by keyboard only: Enter on the announced Каталог link.
  const focus = await focusInfo(page);
  expect(
    focus?.name,
    `focus must rest on the Каталог link before Enter (got "${focus?.name ?? ""}")`,
  ).toMatch(/^Каталог$/);
  const activations: SurfaceTranscript["activations"] = [];
  activations.push({
    action: "Enter on Каталог link",
    utterances: await orca.during(() => page.keyboard.press("Enter"), 4_000),
  });
  await expect(page.locator(".workspace-header")).toBeVisible();

  // Back to the public landing for the zoom pass.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.screenshot({ path: shotPath("public", "landing") });
  const zoom = await zoomPass(page, "public", "landing");

  expect(loaded.landmarks).toBeGreaterThan(0);
  expect(loaded.headings).toBeGreaterThan(0);
  expect(loaded.summary.length).toBeGreaterThan(0);
  expect(zoom.innerWidth).toBeGreaterThanOrEqual(690);
  expect(zoom.innerWidth).toBeLessThanOrEqual(730);
  expect(zoom.horizontalOverflow).toBeLessThanOrEqual(1);

  writeTranscript({
    surface: "public",
    url: "/",
    loadAnnouncement: loaded.summary,
    landmarks: loaded.landmarks,
    headings: loaded.headings,
    steps,
    activations,
    zoom: [zoom],
    shots: [shotPath("public", "landing")],
  });
});

test("buyer workspace: labeled controls, search by keyboard, 200% zoom", async ({
  page,
}) => {
  const orca = speech();
  const loaded = await loadPage(page, orca, "/catalog");
  await expect(page.locator(".catalog-row").first()).toBeVisible();

  // The catalog search field must be reachable and announced by its label.
  const toSearch = await tabUntil(page, orca, /Поиск по каталогу/, 30);
  await expectWalkAnnounced(orca, toSearch);
  const typed = await orca.during(() => page.keyboard.type("рис"), 2_500);
  const results = page.locator(".catalog-row");
  const resultCount = await results.count();
  expect(resultCount).toBeGreaterThan(0);

  // Basket: the review entry point is announced by its name.
  const basketLoaded = await loadPage(page, orca, "/basket");
  await expect(page.getByRole("button", { name: "Проверить закупку" })).toBeVisible();
  const toReview = await tabUntil(page, orca, /Проверить закупку/, 30);
  await expectWalkAnnounced(orca, toReview);
  const activations: SurfaceTranscript["activations"] = [
    {
      action: 'type "рис" into the announced search field',
      utterances: typed,
    },
  ];

  await page.screenshot({ path: shotPath("buyer", "basket") });
  const zoom = await zoomPass(page, "buyer", "basket");

  expect(loaded.landmarks).toBeGreaterThan(0);
  expect(loaded.headings).toBeGreaterThan(0);
  expect(basketLoaded.landmarks).toBeGreaterThan(0);
  expect(zoom.innerWidth).toBeGreaterThanOrEqual(690);
  expect(zoom.innerWidth).toBeLessThanOrEqual(730);
  expect(zoom.horizontalOverflow).toBeLessThanOrEqual(1);

  writeTranscript({
    surface: "buyer",
    url: "/catalog → /basket",
    loadAnnouncement: `${loaded.summary} / ${basketLoaded.summary}`,
    landmarks: loaded.landmarks,
    headings: loaded.headings,
    steps: [...toSearch, ...toReview],
    activations,
    zoom: [zoom],
    shots: [shotPath("buyer", "basket")],
  });
});

async function switchPersonaByKeyboard(
  page: Page,
  orca: OrcaSpeech,
  membershipId: string,
): Promise<{ steps: FocusStep[]; utterances: string[] }> {
  const steps = await tabUntil(page, orca, /Выбор демонстрационной роли/, 30);
  // ArrowDown changes the value immediately in the DOM; the announcements lag
  // behind by seconds, so they are collected over a fixed window afterwards.
  for (let i = 0; i < 20; i += 1) {
    const current = await page.evaluate(() => {
      const el = document.activeElement;
      return el instanceof HTMLSelectElement ? el.value : null;
    });
    if (current === membershipId) break;
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(150);
  }
  const value = await page.evaluate(() => {
    const el = document.activeElement;
    return el instanceof HTMLSelectElement ? el.value : null;
  });
  expect(value, `ArrowDown must select persona ${membershipId}`).toBe(membershipId);
  const utterances = await orca.forDuration(4_000);
  return { steps, utterances };
}

test("supplier workspace: persona switch by keyboard, import screen, 200% zoom", async ({
  page,
}) => {
  const orca = speech();
  // Direct load for the structure announcement, then a keyboard-only persona
  // switch: the combobox must be reachable by Tab and steerable by ArrowDown.
  const loaded = await loadPage(page, orca, "/catalog");
  await expect(page.locator(".catalog-row").first()).toBeVisible();

  const persona = await switchPersonaByKeyboard(page, orca, "mem-sup-alpha-owner");
  await expectWalkAnnounced(orca, persona.steps);
  // The supplier sidebar is the visible proof that the persona switched.
  await expect(page.getByRole("link", { name: "Импорт" })).toBeVisible();

  // Client-side navigation keeps the in-memory persona for the import screen.
  await spaNavigate(page, "/supplier/import");
  await expect(page.getByRole("heading", { name: /импорт/i }).first()).toBeVisible();
  await toDocumentStart(page);

  // Walk the import screen: every interactive control must be named.
  const steps = [...persona.steps];
  for (let i = 0; i < 14; i += 1) {
    const step = await tabStep(page, orca);
    steps.push(step);
  }
  await expectWalkAnnounced(orca, steps.slice(persona.steps.length));

  await page.screenshot({ path: shotPath("supplier", "import") });
  const zoom = await zoomPass(page, "supplier", "import");

  expect(loaded.landmarks).toBeGreaterThan(0);
  expect(loaded.headings).toBeGreaterThan(0);
  expect(zoom.innerWidth).toBeGreaterThanOrEqual(690);
  expect(zoom.innerWidth).toBeLessThanOrEqual(730);
  expect(zoom.horizontalOverflow).toBeLessThanOrEqual(1);

  writeTranscript({
    surface: "supplier",
    url: "/catalog → /supplier/import",
    loadAnnouncement: loaded.summary,
    landmarks: loaded.landmarks,
    headings: loaded.headings,
    steps,
    activations: [
      {
        action: "ArrowDown through the demo persona combobox",
        utterances: persona.utterances,
      },
    ],
    zoom: [zoom],
    shots: [shotPath("supplier", "import")],
  });
});

test("platform admin: moderation queue, audit journal and honest admin gate, 200% zoom", async ({
  page,
}) => {
  const orca = speech();
  const loaded = await loadPage(page, orca, "/catalog");
  await expect(page.locator(".catalog-row").first()).toBeVisible();

  const persona = await switchPersonaByKeyboard(page, orca, "mem-platform-mod");
  await expectWalkAnnounced(orca, persona.steps);
  await expect(page.getByLabel("Выбор демонстрационной роли")).toHaveValue(
    "mem-platform-mod",
  );

  await spaNavigate(page, "/operator");
  await expect(
    page.getByRole("heading", { name: /Кабинет оператора \(демо\)/ }),
  ).toBeVisible();
  await toDocumentStart(page);
  const queueSteps: FocusStep[] = [];
  for (let i = 0; i < 12; i += 1) {
    const step = await tabStep(page, orca);
    queueSteps.push(step);
  }
  await expectWalkAnnounced(orca, queueSteps);

  await spaNavigate(page, "/operator/audit");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await toDocumentStart(page);
  const auditSteps: FocusStep[] = [];
  for (let i = 0; i < 10; i += 1) {
    const step = await tabStep(page, orca);
    auditSteps.push(step);
  }
  await expectWalkAnnounced(orca, auditSteps);

  // Demo build: the honest "no local Supabase contour" gate, never fake
  // moderation data. It must still announce its heading and explanation.
  await spaNavigate(page, "/admin");
  await expect(page.locator("main h1").first()).toBeVisible();
  await toDocumentStart(page);
  const gateSteps: FocusStep[] = [];
  for (let i = 0; i < 8; i += 1) {
    const step = await tabStep(page, orca);
    gateSteps.push(step);
  }
  await expectWalkAnnounced(orca, gateSteps);

  await page.screenshot({ path: shotPath("admin", "gate") });
  const zoom = await zoomPass(page, "admin", "gate");

  expect(loaded.landmarks).toBeGreaterThan(0);
  expect(loaded.headings).toBeGreaterThan(0);
  expect(zoom.innerWidth).toBeGreaterThanOrEqual(690);
  expect(zoom.innerWidth).toBeLessThanOrEqual(730);
  expect(zoom.horizontalOverflow).toBeLessThanOrEqual(1);

  writeTranscript({
    surface: "admin",
    url: "/catalog → /operator → /operator/audit → /admin",
    loadAnnouncement: loaded.summary,
    landmarks: loaded.landmarks,
    headings: loaded.headings,
    steps: [...persona.steps, ...queueSteps, ...auditSteps, ...gateSteps],
    activations: [
      {
        action: "ArrowDown through the demo persona combobox",
        utterances: persona.utterances,
      },
    ],
    zoom: [zoom],
    shots: [shotPath("admin", "gate")],
  });
});
