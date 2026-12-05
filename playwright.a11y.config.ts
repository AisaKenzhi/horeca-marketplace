import { defineConfig } from "@playwright/test";

/**
 * Local-only configuration for the A11Y-MANUAL-01 screen-reader pass.
 *
 * Unlike the Chromium e2e suite, this project runs a real, headed Firefox
 * inside the local Xvfb display where a real Orca screen reader is attached
 * through AT-SPI. The test asserts on what Orca actually says (parsed from its
 * debug log), drives everything through the keyboard, and verifies the real
 * 200% browser zoom instead of a viewport proxy.
 *
 * The stack (Xvfb, speech-dispatcher, Orca) is prepared by
 * scripts/a11y-screenreader-run.mjs; run it from a machine with the Debian
 * packages listed in that script. CI does not run this project: it is manual
 * evidence collected by an agent, not an automated gate, and an automated pass
 * never replaces listening with a real screen-reader user.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 480_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results/a11y",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    screenshot: "off",
  },
  projects: [
    {
      name: "sr-firefox",
      use: {
        browserName: "firefox",
        headless: false,
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: "npm run preview",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
