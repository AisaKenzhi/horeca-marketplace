import { describe, expect, it } from "vitest";
import {
  computePilotMetrics,
  evaluatePilotStop,
  isWithinPilotBaseline,
  PILOT_BASELINE,
  PILOT_THRESHOLDS,
  type PilotRequestOutcome,
} from "./pilot";

const submittedAt = "2026-12-01T09:00:00.000Z";

function requests(
  count: number,
  overrides: Partial<PilotRequestOutcome> = {},
): PilotRequestOutcome[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `pilot-request-${index + 1}`,
    supplierResponded: true,
    buyerAccepted: index % 2 === 0,
    staleTerms: false,
    submittedAt,
    respondedAt: "2026-12-01T12:00:00.000Z",
    ...overrides,
  }));
}

const cleanInput = {
  requests: requests(PILOT_THRESHOLDS.minimumRequests),
  duplicateRequestCount: 0,
  foreignTenantDisclosures: 0,
  unknownPriceObservations: 0,
};

describe("PILOT-01 synthetic baseline", () => {
  it("declares the Almaty cohort and bounded synthetic volume", () => {
    expect(PILOT_BASELINE.city).toBe("Алматы");
    expect(PILOT_BASELINE.segments).toEqual(["независимые кафе"]);
    expect(PILOT_BASELINE.categories).toEqual([
      "упакованная бакалея",
      "безалкогольные напитки",
    ]);
    expect(PILOT_BASELINE.buyerLocations).toHaveLength(2);
    expect(PILOT_BASELINE.suppliers).toHaveLength(2);
    expect(PILOT_BASELINE.maxRequests).toBe(10);
    expect(PILOT_BASELINE.currency).toBe("KZT");
  });

  it("keeps a request inside the declared cohort", () => {
    expect(
      isWithinPilotBaseline(
        { id: "pilot-request-1" },
        PILOT_BASELINE.buyerLocations.map((location) => location.id),
      ),
    ).toBe(false);
    expect(isWithinPilotBaseline({ id: "pilot-request-1" }, ["pilot-request-1"])).toBe(
      true,
    );
  });
});

describe("PILOT-01 metrics", () => {
  it("computes deterministic rates with explicit denominators", () => {
    const metrics = computePilotMetrics(cleanInput);
    expect(metrics.totalRequests).toBe(10);
    expect(metrics.responseRate).toBe(1);
    expect(metrics.acceptanceRate).toBe(0.5);
    expect(metrics.staleShare).toBe(0);
    expect(metrics.medianResponseHours).toBe(3);
    expect(evaluatePilotStop(metrics)).toEqual([]);
  });

  it("returns zero instead of NaN for an empty cohort", () => {
    const metrics = computePilotMetrics({
      requests: [],
      duplicateRequestCount: 0,
      foreignTenantDisclosures: 0,
      unknownPriceObservations: 0,
    });
    expect(Number.isNaN(metrics.responseRate)).toBe(false);
    expect(metrics.responseRate).toBe(0);
    expect(metrics.medianResponseHours).toBe(0);
    expect(evaluatePilotStop(metrics)).toContain("insufficient_sample");
  });

  it("stops on a low supplier response rate", () => {
    const input = {
      ...cleanInput,
      requests: requests(10, { supplierResponded: false, respondedAt: null }),
    };
    expect(evaluatePilotStop(computePilotMetrics(input))).toContain("low_response_rate");
  });

  it("stops on excessive stale terms and slow median response", () => {
    const input = {
      ...cleanInput,
      requests: requests(10, {
        staleTerms: true,
        respondedAt: "2026-12-03T10:00:00.000Z",
      }),
    };
    const reasons = evaluatePilotStop(computePilotMetrics(input));
    expect(reasons).toContain("high_stale_share");
    expect(reasons).toContain("slow_response");
  });

  it("stops immediately on duplicate requests or foreign tenant disclosure", () => {
    const duplicate = evaluatePilotStop(
      computePilotMetrics({ ...cleanInput, duplicateRequestCount: 1 }),
    );
    const foreign = evaluatePilotStop(
      computePilotMetrics({ ...cleanInput, foreignTenantDisclosures: 1 }),
    );
    expect(duplicate).toContain("duplicate_request");
    expect(foreign).toContain("foreign_tenant_disclosure");
  });
});
