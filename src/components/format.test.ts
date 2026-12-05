import { describe, expect, it } from "vitest";
import { describePackaging } from "@/components/format";
import type { SupplierOffer } from "@/domain/entities";
import type { BaseUnit, PackagingSpec } from "@/domain/packaging";
import { offerAlphaFlour } from "../../tests/fixtures";

function packagingWith(
  label: string,
  unitsPerSellUnit: number,
  amount: number,
  baseUnit: BaseUnit,
): PackagingSpec {
  return {
    sellUnit: { label, unitsPerSellUnit, packSize: { amount, baseUnit } },
    moq: 1,
    orderStep: 1,
  };
}

function offerWith(packaging: PackagingSpec): SupplierOffer {
  return { ...offerAlphaFlour, packaging };
}

describe("describePackaging — UI-POLISH-01 pack badge", () => {
  it("does not repeat a size the sell-unit label already states", () => {
    // Regression: the badge used to render "мешок 5 кг · 5 kg · = 5 kg".
    expect(describePackaging(offerWith(packagingWith("мешок 5 кг", 1, 5, "kg")))).toBe(
      "мешок 5 кг",
    );
  });

  it("localizes base units instead of leaking the storage token", () => {
    const text = describePackaging(offerWith(packagingWith("упаковка", 1, 5, "kg")));
    expect(text).toBe("упаковка · 5 кг");
    expect(text).not.toMatch(/\bkg\b/);
  });

  it("keeps the exact descriptor when the label is generic", () => {
    expect(describePackaging(offerWith(packagingWith("упаковка", 1, 1, "l")))).toBe(
      "упаковка · 1 л",
    );
  });

  it("shows the multi-pack coefficient without a redundant total", () => {
    expect(describePackaging(offerWith(packagingWith("Короб", 6, 1, "kg")))).toBe(
      "Короб · 6 × 1 кг",
    );
  });

  it("does not duplicate a multi-pack descriptor already in the label", () => {
    expect(
      describePackaging(offerWith(packagingWith("короб 6 × 1 кг", 6, 1, "kg"))),
    ).toBe("короб 6 × 1 кг");
  });

  it("leaves a bare unit label for a single-unit pack as-is", () => {
    expect(describePackaging(offerWith(packagingWith("кг", 1, 1, "kg")))).toBe("кг");
  });

  it("localizes pieces and handles decimal pack sizes with a comma", () => {
    expect(describePackaging(offerWith(packagingWith("упаковка", 1, 100, "piece")))).toBe(
      "упаковка · 100 шт.",
    );
    expect(describePackaging(offerWith(packagingWith("бут. 0,5 л", 1, 0.5, "l")))).toBe(
      "бут. 0,5 л",
    );
  });

  it("does not treat a unit letter inside a word as the stated size", () => {
    // Devin Review regression: `л` inside "бутылка" used to hide `1 л`.
    expect(describePackaging(offerWith(packagingWith("бутылка", 1, 1, "l")))).toBe(
      "бутылка · 1 л",
    );
  });

  it("does not match a size inside a larger amount", () => {
    expect(describePackaging(offerWith(packagingWith("мешок 15 кг", 1, 5, "kg")))).toBe(
      "мешок 15 кг · 5 кг",
    );
  });

  it("does not match a multipack descriptor inside a larger count", () => {
    expect(
      describePackaging(offerWith(packagingWith("короб 16 × 1 кг", 6, 1, "kg"))),
    ).toBe("короб 16 × 1 кг · 6 × 1 кг");
  });
});
