/**
 * PILOT-01 — deterministic synthetic baseline and metric rules for the Almaty
 * rehearsal. This is local planning arithmetic, not a market claim and not a
 * payment, reservation or real supplier/buyer record.
 */

export const PILOT_BASELINE = {
  city: "Алматы",
  segments: ["независимые кафе"],
  categories: ["упакованная бакалея", "безалкогольные напитки"],
  buyerLocations: [
    { id: "pilot-loc-a", name: "Синтетическое кафе A" },
    { id: "pilot-loc-b", name: "Синтетическое кафе B" },
  ],
  suppliers: [
    { id: "pilot-sup-a", displayName: "Синтетический поставщик A" },
    { id: "pilot-sup-b", displayName: "Синтетический поставщик B" },
  ],
  maxRequests: 10,
  currency: "KZT",
} as const;

/** Reversible synthetic evaluation thresholds; not commercial commitments. */
export const PILOT_THRESHOLDS = {
  minimumRequests: 10,
  minimumResponseRate: 0.6,
  maximumStaleShare: 0.2,
  maximumMedianResponseHours: 48,
  maximumDuplicateRequests: 0,
  maximumForeignDisclosures: 0,
} as const;

export type PilotRequestOutcome = {
  readonly id: string;
  readonly supplierResponded: boolean;
  readonly buyerAccepted: boolean;
  readonly staleTerms: boolean;
  readonly submittedAt: string;
  readonly respondedAt: string | null;
};

export type PilotMetricsInput = {
  readonly requests: readonly PilotRequestOutcome[];
  readonly duplicateRequestCount: number;
  readonly foreignTenantDisclosures: number;
  readonly unknownPriceObservations: number;
};

export type PilotMetrics = {
  readonly totalRequests: number;
  readonly responseRate: number;
  readonly acceptanceRate: number;
  readonly staleShare: number;
  readonly medianResponseHours: number;
  readonly duplicateRequestCount: number;
  readonly foreignTenantDisclosures: number;
  readonly unknownPriceObservations: number;
};

export type PilotStopReason =
  | "insufficient_sample"
  | "low_response_rate"
  | "high_stale_share"
  | "slow_response"
  | "duplicate_request"
  | "foreign_tenant_disclosure";

function ratio(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return numerator / denominator;
}

function responseHours(request: PilotRequestOutcome): number | null {
  if (request.respondedAt === null) return null;
  const submitted = Date.parse(request.submittedAt);
  const responded = Date.parse(request.respondedAt);
  if (
    !Number.isFinite(submitted) ||
    !Number.isFinite(responded) ||
    responded < submitted
  ) {
    return null;
  }
  return (responded - submitted) / 3_600_000;
}

export function computePilotMetrics(input: PilotMetricsInput): PilotMetrics {
  const total = input.requests.length;
  const responded = input.requests.filter((request) => request.supplierResponded).length;
  const accepted = input.requests.filter((request) => request.buyerAccepted).length;
  const stale = input.requests.filter((request) => request.staleTerms).length;
  const durations = input.requests
    .map(responseHours)
    .filter((hours): hours is number => hours !== null)
    .sort((a, b) => a - b);
  const middle = Math.floor(durations.length / 2);
  const median =
    durations.length === 0
      ? 0
      : durations.length % 2 === 1
        ? (durations[middle] ?? 0)
        : ((durations[middle - 1] ?? 0) + (durations[middle] ?? 0)) / 2;

  return {
    totalRequests: total,
    responseRate: ratio(responded, total),
    acceptanceRate: ratio(accepted, total),
    staleShare: ratio(stale, total),
    medianResponseHours: median,
    duplicateRequestCount: input.duplicateRequestCount,
    foreignTenantDisclosures: input.foreignTenantDisclosures,
    unknownPriceObservations: input.unknownPriceObservations,
  };
}

export function evaluatePilotStop(metrics: PilotMetrics): readonly PilotStopReason[] {
  const reasons: PilotStopReason[] = [];
  if (metrics.totalRequests < PILOT_THRESHOLDS.minimumRequests) {
    reasons.push("insufficient_sample");
  }
  if (metrics.responseRate < PILOT_THRESHOLDS.minimumResponseRate) {
    reasons.push("low_response_rate");
  }
  if (metrics.staleShare > PILOT_THRESHOLDS.maximumStaleShare) {
    reasons.push("high_stale_share");
  }
  if (metrics.medianResponseHours > PILOT_THRESHOLDS.maximumMedianResponseHours) {
    reasons.push("slow_response");
  }
  if (metrics.duplicateRequestCount > PILOT_THRESHOLDS.maximumDuplicateRequests) {
    reasons.push("duplicate_request");
  }
  if (metrics.foreignTenantDisclosures > PILOT_THRESHOLDS.maximumForeignDisclosures) {
    reasons.push("foreign_tenant_disclosure");
  }
  return reasons;
}

/** Every test request must stay inside the declared synthetic cohort. */
export function isWithinPilotBaseline(
  request: Pick<PilotRequestOutcome, "id">,
  knownIds: readonly string[],
): boolean {
  return knownIds.includes(request.id);
}
