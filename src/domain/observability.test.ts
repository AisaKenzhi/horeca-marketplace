import { describe, expect, it } from "vitest";
import {
  deriveReadiness,
  evaluateAlerts,
  newCorrelationId,
  sanitizeLogEvent,
  STALE_AFTER_MS,
  type DependencyObservation,
} from "./observability";

const now = "2026-12-03T10:00:00.000Z";

function observation(
  overrides: Partial<DependencyObservation> = {},
): DependencyObservation {
  return {
    id: "auth",
    status: "ok",
    observedAt: now,
    latencyMs: 12,
    reasonCode: "none",
    required: true,
    ...overrides,
  };
}

describe("local readiness", () => {
  it("is ok only when every required dependency is freshly ok", () => {
    const snapshot = deriveReadiness(
      [
        observation(),
        observation({ id: "data" }),
        observation({
          id: "notifications",
          status: "not_configured",
          reasonCode: "provider_not_configured",
          required: false,
        }),
      ],
      now,
    );
    expect(snapshot.overall).toBe("ok");
    expect(evaluateAlerts(snapshot)).toEqual([]);
  });

  it("marks an unavailable required dependency and raises a critical alert", () => {
    const snapshot = deriveReadiness(
      [
        observation(),
        observation({
          id: "data",
          status: "unavailable",
          reasonCode: "data_failed",
        }),
      ],
      now,
    );
    expect(snapshot.overall).toBe("unavailable");
    expect(evaluateAlerts(snapshot)).toEqual([
      { rule: "required_unavailable", severity: "critical", dependencyId: "data" },
    ]);
  });

  it("treats a degraded required dependency as limited, not healthy", () => {
    const snapshot = deriveReadiness(
      [
        observation({ id: "auth", status: "degraded", reasonCode: "timeout" }),
        observation({ id: "data" }),
      ],
      now,
    );
    expect(snapshot.overall).toBe("degraded");
    expect(evaluateAlerts(snapshot)).toEqual([
      { rule: "required_degraded", severity: "warning", dependencyId: "auth" },
    ]);
  });

  it("never presents a stale ok as current", () => {
    const stale = new Date(Date.parse(now) - STALE_AFTER_MS - 1).toISOString();
    const snapshot = deriveReadiness(
      [
        observation({ observedAt: stale }),
        observation({ id: "data", observedAt: stale }),
      ],
      now,
    );
    expect(snapshot.overall).toBe("degraded");
    expect(snapshot.dependencies.every((dependency) => dependency.stale)).toBe(true);
    expect(snapshot.dependencies[0]?.effectiveStatus).toBe("unknown");
    expect(evaluateAlerts(snapshot).map((alert) => alert.rule)).toEqual([
      "observation_stale",
      "observation_stale",
    ]);
  });

  it("never expires a configuration declaration, only probe results", () => {
    const stale = new Date(Date.parse(now) - STALE_AFTER_MS - 1).toISOString();
    const snapshot = deriveReadiness(
      [
        observation(),
        observation({ id: "data" }),
        observation({
          id: "payment",
          status: "not_configured",
          reasonCode: "provider_not_configured",
          required: false,
          observedAt: stale,
          latencyMs: null,
        }),
        observation({
          id: "delivery",
          status: "not_configured",
          reasonCode: "provider_not_configured",
          required: false,
          observedAt: stale,
          latencyMs: null,
        }),
      ],
      now,
    );
    expect(snapshot.overall).toBe("ok");
    const payment = snapshot.dependencies.find(
      (dependency) => dependency.id === "payment",
    );
    expect(payment).toMatchObject({ effectiveStatus: "not_configured", stale: false });
    expect(evaluateAlerts(snapshot)).toEqual([]);
  });

  it("does not optimistically assume a missing required dependency", () => {
    const snapshot = deriveReadiness([observation()], now);
    expect(snapshot.overall).toBe("degraded");
    expect(snapshot.dependencies.map((dependency) => dependency.id)).toEqual([
      "auth",
      "data",
    ]);
    expect(snapshot.dependencies[1]?.effectiveStatus).toBe("unknown");
  });

  it("keeps optional gaps neutral and ignores invalid input", () => {
    const snapshot = deriveReadiness(
      [
        observation(),
        observation({ id: "data" }),
        observation({
          id: "payment",
          status: "unavailable",
          reasonCode: "provider_not_configured",
          required: false,
        }),
        {
          ...observation({ id: "delivery" }),
          status: "exploded" as DependencyObservation["status"],
        },
      ],
      now,
      ["auth", "data"],
    );
    expect(snapshot.overall).toBe("ok");
    expect(evaluateAlerts(snapshot)).toEqual([]);
    expect(snapshot.dependencies.some((dependency) => dependency.id === "delivery")).toBe(
      false,
    );
  });
});

describe("redacted local log event", () => {
  const base = {
    level: "warn",
    event: "health.probe",
    correlationId: "5f2b1c7a-6d0e-4c1e-9a1f-2b3c4d5e6f70",
    route: "/admin/health",
    errorCode: "data_failed",
    durationMs: 42,
    count: 2,
  };

  it("accepts the allow-list and drops every other key without copying values", () => {
    const result = sanitizeLogEvent({
      ...base,
      email: "buyer@example.test",
      token: "sb_secret_should_never_appear",
      payload: { note: "private" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected acceptance");
    expect(result.event).toEqual({
      ...base,
      level: "warn",
      route: "/admin/health",
      errorCode: "data_failed",
      durationMs: 42,
      count: 2,
      droppedKeys: ["email", "payload", "token"],
    });
    const serialized = JSON.stringify(result.event);
    expect(serialized).not.toContain("buyer@example.test");
    expect(serialized).not.toContain("sb_secret_should_never_appear");
    expect(serialized).not.toContain("private");
  });

  it("rejects a personal string in place of an event name", () => {
    expect(sanitizeLogEvent({ ...base, event: "buyer@example.test" })).toMatchObject({
      ok: false,
      reason: "invalid_event",
    });
    expect(sanitizeLogEvent({ ...base, event: "User 42 failed" })).toMatchObject({
      ok: false,
      reason: "invalid_event",
    });
  });

  it("requires a uuid correlation id and safe scalar values", () => {
    expect(
      sanitizeLogEvent({ ...base, correlationId: "user-email@example.test" }),
    ).toMatchObject({ ok: false, reason: "invalid_correlation_id" });
    expect(sanitizeLogEvent({ ...base, durationMs: -1 })).toMatchObject({
      ok: false,
      reason: "invalid_value",
    });
    expect(sanitizeLogEvent({ ...base, errorCode: "buyer@example.test" })).toMatchObject({
      ok: false,
      reason: "invalid_value",
    });
    expect(sanitizeLogEvent({ ...base, count: 1.5 })).toMatchObject({
      ok: false,
      reason: "invalid_value",
    });
  });

  it("defaults an unknown level to info instead of trusting free text", () => {
    const result = sanitizeLogEvent({ ...base, level: "debug: private note" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.event.level).toBe("info");
  });

  it("generates a fresh uuid correlation id", () => {
    const first = newCorrelationId();
    const second = newCorrelationId();
    expect(first).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(second).not.toBe(first);
  });
});
