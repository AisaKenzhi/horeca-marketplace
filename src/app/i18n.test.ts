import { describe, expect, it } from "vitest";
import { MESSAGES, getMessages, LOCALES } from "@/app/i18n";

/**
 * The review copy must keep two different delivery facts apart:
 * - unknown zone COVERAGE blocks the group (it stays in the basket);
 * - an unknown delivery FEE does not block anything and is never shown as 0.
 * The old notice claimed both stopped the submission.
 */
describe("review delivery copy", () => {
  it("ru distinguishes blocking coverage from a non-blocking unknown fee", () => {
    const review = getMessages("ru").review;
    expect(review.consentNotice).toMatch(/зону доставки/);
    expect(review.consentNotice).toMatch(/не блокирует/);
    expect(review.consentNotice).not.toMatch(/Отправка недоступна/);
    expect(review.deliveryUnknown).toBeTruthy();
    expect(review.deliveryUnknownNote).toMatch(/не блокирует/);
    expect(review.deliveryUnknownNote).toMatch(/не ноль/);
  });

  it("kk says the same in Kazakh instead of falling back to Russian", () => {
    const review = getMessages("kk").review;
    expect(review.consentNotice).toMatch(/аймағын/);
    expect(review.consentNotice).toMatch(/бұғаттамайды/);
    expect(review.consentNotice).not.toMatch(/зону доставки/);
    expect(review.deliveryUnknownNote).toMatch(/нөл/);
    expect(review.deliveryUnknownNote).not.toMatch(/не блокирует/);
  });
});

/**
 * LOC-01: `kk` used to be `kk: ru`. These assertions fail if the alias comes
 * back or if a critical-path key is silently left in Russian. Loanwords that
 * are genuinely identical (Каталог, Алматы) are not asserted.
 */
describe("kk is a real translation, not an alias of ru", () => {
  const kk = MESSAGES.kk;
  const ru = MESSAGES.ru;

  it.each(LOCALES)("has a catalogue for %s", (locale) => {
    expect(getMessages(locale)).toBeTruthy();
  });

  it("translates navigation and shell copy", () => {
    expect(kk.nav.basket).toBe("Себет");
    expect(kk.nav.basket).not.toBe(ru.nav.basket);
    expect(kk.nav.documents).toBe("Құжаттар");
    expect(kk.nav.organization).toBe("Ұйым");
    expect(kk.shell.roleBuyer).toBe("САТЫП АЛУШЫ КАБИНЕТІ");
    expect(kk.shell.menu).toBe("Мәзір");
    expect(kk.shell.notFound).toBe("Бет табылмады.");
  });

  it("translates the buyer, supplier and platform critical paths", () => {
    expect(kk.catalog.heading).toMatch(/Ас үй/);
    expect(kk.basket.title).toBe("Сіздің себетіңіз");
    expect(kk.review.heading).toBe("Сатып алуды тексеріңіз");
    expect(kk.procurement.heading).toBe("Сатып алулар");
    expect(kk.settings.title).toBe("Ұйым және нүктелер");
    expect(kk.supplier.heading).toBe("Жеткізуші кабинеті");
    expect(kk.admin.navOrganizations).toBe("Ұйымдар");
    expect(kk.statuses.fulfillment).toBe("Орындалу");
    expect(kk.format.availability.inStock).toBe("Қолжетімді");
    expect(kk.format.units.piece).toBe("дана");
  });

  it("keeps the honest operational disclaimers", () => {
    expect(kk.app.demoBanner).toMatch(/жіберілмейді/);
    expect(kk.review.notAPayment).toMatch(/төленетін сома емес/);
    expect(kk.receiving.noRefundNote).toMatch(/қайтару/);
    expect(kk.notifications.unavailable).toMatch(/қосылмаған/);
    expect(kk.about.faq[1]!.a).toMatch(/қосылмаған/);
    expect(kk.about.lead).not.toMatch(/үлгі|концепт|синтетикалық/);
  });

  it("localizes currency-adjacent and unit copy without adding FX", () => {
    expect(kk.common.price).toBe("Баға");
    expect(kk.format.units.kg).toBe("кг");
    expect(kk.format.units.l).toBe("л");
    expect(kk.forSuppliers.values[0]!.body).toMatch(/валюта/);
    expect(kk.about.lead).not.toMatch(/конвертац|FX|курс/i);
  });
});

/**
 * LOC-02: English is a real third catalogue, not a copy of Russian. The
 * structural parity check fails if any locale is missing a key or an array
 * item, and the content checks fail if English drifts back to Russian or
 * starts claiming a live service.
 */
function keyPaths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => keyPaths(item, `${prefix}[${index}]`));
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      keyPaths(child, prefix === "" ? key : `${prefix}.${key}`),
    );
  }
  return [prefix];
}

describe("en is a complete, real translation", () => {
  it.each(["kk", "en"] as const)("%s has the same key structure as ru", (locale) => {
    expect(keyPaths(MESSAGES[locale])).toEqual(keyPaths(MESSAGES.ru));
  });

  it("translates navigation, shell and critical paths", () => {
    const en = MESSAGES.en;
    expect(en.nav.basket).toBe("Basket");
    expect(en.nav.catalog).toBe("Catalog");
    expect(en.shell.roleBuyer).toBe("BUYER WORKSPACE");
    expect(en.catalog.heading).toMatch(/kitchen/i);
    expect(en.review.notAPayment).toMatch(/not an amount due/i);
    expect(en.statuses.fulfillment).toBe("Fulfilment");
    expect(en.format.units.piece).toBe("pc");
    expect(en.landing.heroNote).toMatch(/not an order/i);
    expect(en.about.faqTitle).toBe("Frequently asked questions");
  });

  it("keeps English free of Russian and of demo/prototype claims", () => {
    const enJson = JSON.stringify(MESSAGES.en);
    expect(enJson).not.toMatch(/[А-Яа-яЁё]/);
    expect(enJson.toLowerCase()).not.toMatch(
      /\b(demo|prototype|beta|concept|synthetic|fictional)\b/,
    );
    expect(enJson).not.toMatch(/local contour|working environment|example data/i);
  });

  it("keeps the honest boundaries in English", () => {
    const en = MESSAGES.en;
    expect(en.about.faq[1]!.a).toMatch(/not connected/i);
    expect(en.review.notAPayment).toMatch(/not an amount due/i);
    expect(en.app.demoBanner).toMatch(/not sent/i);
  });
});
