/**
 * Display helpers. Pure formatting only; user-facing text comes from i18n.
 */

import type { Messages } from "@/app/i18n";
import { type AvailabilityStatus, type TimestampedValue } from "@/domain/freshness";
import type { BaseUnit } from "@/domain/packaging";
import type { SupplierOffer } from "@/domain/entities";

function baseUnitLabel(unit: BaseUnit, messages: Messages): string {
  const units = messages.format.units;
  return unit === "kg" ? units.kg : unit === "l" ? units.l : units.piece;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/,/g, ".")
    .replace(/[×]/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Matches a token sequence, not an arbitrary substring: `1 л` must not match
 * inside `бутылка` (the letter `л`) or `1000 л`, and `6 × 1 кг` must not match
 * inside `16 × 1 кг`. Digits, letters and decimal separators are token
 * boundaries; `×`/`x` are equivalent and whitespace is flexible (`1л`, `1 л`).
 */
function mentionsSequence(normalizedLabel: string, sequence: string): boolean {
  const pattern = normalize(sequence).split(" ").map(escapeRegex).join("\\s*");
  return new RegExp(`(?<![0-9a-zа-яё])${pattern}(?![0-9a-zа-яё])`).test(normalizedLabel);
}

/**
 * Does the free-text sell-unit label already state the pack size? Labels come
 * from the seed and from supplier CSV imports, so the same physical pack can
 * be described as "мешок 5 кг", "банка 1 кг" or just "кг". When it does, the
 * badge must not repeat the amount again (`мешок 5 кг · 5 кг · = 5 кг`).
 */
function labelMentionsSize(label: string, amount: number, unitLabel: string): boolean {
  const normalized = normalize(label);
  // A bare unit label ("кг", "л", "шт.") states the size only for a
  // single-unit pack, and only as the whole label: substring matching would
  // read the `л` inside "бутылка" as "1 л".
  if (amount === 1 && normalized === unitLabel) return true;
  return mentionsSequence(normalized, `${amount} ${unitLabel}`);
}

/**
 * One-line packaging descriptor that matches the prototype: `Мешок · 5 кг`,
 * `Короб · 6 × 1 кг`. It never repeats what the label already says and never
 * appends a redundant `= total` line for a single-unit pack.
 */
export function describePackaging(offer: SupplierOffer, messages: Messages): string {
  const { sellUnit } = offer.packaging;
  const unitLabel = baseUnitLabel(sellUnit.packSize.baseUnit, messages);
  const amountText = `${sellUnit.packSize.amount} ${unitLabel}`;

  if (sellUnit.unitsPerSellUnit > 1) {
    const descriptor = `${sellUnit.unitsPerSellUnit} × ${amountText}`;
    return mentionsSequence(normalize(sellUnit.label), descriptor)
      ? sellUnit.label
      : `${sellUnit.label} · ${descriptor}`;
  }

  return labelMentionsSize(sellUnit.label, sellUnit.packSize.amount, unitLabel)
    ? sellUnit.label
    : `${sellUnit.label} · ${amountText}`;
}

export function availabilityLabel(
  a: TimestampedValue<AvailabilityStatus>,
  messages: Messages,
): string {
  if (a.value === null) return messages.format.availabilityUnknown;
  switch (a.value) {
    case "in_stock":
      return messages.format.availability.inStock;
    case "low_stock":
      return messages.format.availability.lowStock;
    case "out_of_stock":
      return messages.format.availability.outOfStock;
    case "on_request":
      return messages.format.availability.onRequest;
  }
}

export function relativeAge(
  observedAt: string | null,
  nowIso: string,
  messages: Messages,
): string {
  if (observedAt === null) return "—";
  const diffMs = Date.parse(nowIso) - Date.parse(observedAt);
  if (!Number.isFinite(diffMs) || diffMs < 0) return "—";
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 1) return messages.format.justNow;
  if (hours < 24) return `${hours} ${messages.format.hoursAgoSuffix}`;
  const days = Math.floor(hours / 24);
  return `${days} ${messages.format.daysAgoSuffix}`;
}
