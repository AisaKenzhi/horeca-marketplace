/**
 * Display helpers. Pure formatting only; keep user-facing text in i18n.
 */

import {
  AVAILABILITY_LABELS,
  type AvailabilityStatus,
  type TimestampedValue,
} from "@/domain/freshness";
import type { BaseUnit } from "@/domain/packaging";
import type { SupplierOffer } from "@/domain/entities";

/**
 * Base units are shown in Russian, not the storage token: `kg`/`l` are
 * implementation values from the domain model and read as English in the UI.
 * UI-POLISH-01 localized them to `кг`/`л`/`шт.`; LOC-01 makes the labels
 * locale-aware.
 */
const BASE_UNIT_LABELS: Record<BaseUnit, string> = {
  kg: "кг",
  l: "л",
  piece: "шт.",
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/,/g, ".").replace(/\s+/g, " ").trim();
}

/**
 * Does the free-text sell-unit label already state the pack size? Labels come
 * from the seed and from supplier CSV imports, so the same physical pack can
 * be described as "мешок 5 кг", "банка 1 кг" or just "кг". When it does, the
 * badge must not repeat the amount again (`мешок 5 кг · 5 кг · = 5 кг`).
 */
function labelMentionsSize(label: string, amount: number, unitLabel: string): boolean {
  const normalized = normalize(label);
  const amountText = String(amount);
  if (
    normalized.includes(`${amountText} ${unitLabel}`) ||
    normalized.includes(`${amountText}${unitLabel}`)
  ) {
    return true;
  }
  // A bare unit label ("кг", "л") for a single-unit pack already states it.
  return amount === 1 && normalized.includes(unitLabel);
}

/**
 * One-line packaging descriptor that matches the prototype: `Мешок · 5 кг`,
 * `Короб · 6 × 1 кг`. It never repeats what the label already says and never
 * appends a redundant `= total` line for a single-unit pack.
 */
export function describePackaging(offer: SupplierOffer): string {
  const { sellUnit } = offer.packaging;
  const unitLabel = BASE_UNIT_LABELS[sellUnit.packSize.baseUnit];
  const amountText = `${sellUnit.packSize.amount} ${unitLabel}`;

  if (sellUnit.unitsPerSellUnit > 1) {
    const descriptor = `${sellUnit.unitsPerSellUnit} × ${amountText}`;
    return normalize(sellUnit.label).includes(normalize(descriptor))
      ? sellUnit.label
      : `${sellUnit.label} · ${descriptor}`;
  }

  return labelMentionsSize(sellUnit.label, sellUnit.packSize.amount, unitLabel)
    ? sellUnit.label
    : `${sellUnit.label} · ${amountText}`;
}

export function availabilityLabel(a: TimestampedValue<AvailabilityStatus>): string {
  if (a.value === null) return "наличие не указано";
  return AVAILABILITY_LABELS[a.value];
}

export function relativeAge(observedAt: string | null, nowIso: string): string {
  if (observedAt === null) return "—";
  const diffMs = Date.parse(nowIso) - Date.parse(observedAt);
  if (!Number.isFinite(diffMs) || diffMs < 0) return "—";
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 1) return "только что (демо)";
  if (hours < 24) return `${hours} ч назад (демо)`;
  const days = Math.floor(hours / 24);
  return `${days} дн. назад (демо)`;
}
