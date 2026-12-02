import { describe, expect, it } from "vitest";
import { getMessages, LOCALES } from "@/app/i18n";

/**
 * The review copy must keep two different delivery facts apart:
 * - unknown zone COVERAGE blocks the group (it stays in the basket);
 * - an unknown delivery FEE does not block anything and is never shown as 0.
 * The old notice claimed both stopped the submission.
 */
describe("review delivery copy across locales", () => {
  it.each(LOCALES)(
    "distinguishes blocking coverage from a non-blocking unknown fee (%s)",
    (locale) => {
      const review = getMessages(locale).review;
      expect(review.consentNotice).toMatch(/зону доставки/);
      expect(review.consentNotice).toMatch(/не блокирует/);
      expect(review.consentNotice).not.toMatch(/Отправка недоступна/);
      expect(review.deliveryUnknown).toBeTruthy();
      expect(review.deliveryUnknownNote).toMatch(/не блокирует/);
      expect(review.deliveryUnknownNote).toMatch(/не ноль/);
    },
  );
});
