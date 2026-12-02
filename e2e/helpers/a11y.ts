import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/**
 * Shared axe gate for the local E2E suite.
 *
 * The scan must read the *settled* UI: a colour transition that is still
 * running yields blended, temporarily low-contrast colours, which made the
 * auth tab switch flaky on a loaded runner while the final tokens pass. Only
 * finite animations are awaited — the looping loading pulse never finishes.
 *
 * This does not soften the gate: every detectable WCAG 2.1 A/AA violation in
 * the stable screen still fails the test.
 */
export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] as const;

export async function settleFiniteAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document.getAnimations().filter((animation) => {
      const endTime = animation.effect?.getComputedTiming().endTime ?? 0;
      return Number.isFinite(endTime);
    });
    await Promise.all(
      finite.map((animation) => animation.finished.catch(() => undefined)),
    );
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
    );
  });
}

export async function expectNoA11yViolations(page: Page, screen: string): Promise<void> {
  await settleFiniteAnimations(page);
  const { violations } = await new AxeBuilder({ page })
    .withTags([...WCAG_TAGS])
    .analyze();
  const summary = violations
    .map(
      (v) =>
        `[${v.impact}] ${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    )
    .join("\n");
  expect(violations, `a11y violations on ${screen}:\n${summary}`).toEqual([]);
}
