import { describe, expect, it, vi } from "vitest";
import {
  reevaluateObservability,
  runLocalObservability,
  type ObservabilityProbeClient,
} from "./observability";

const now = "2026-12-03T10:00:00.000Z";

function fakeClient(overrides: {
  session?: unknown;
  sessionError?: unknown;
  rpcData?: unknown;
  rpcError?: unknown;
  rpc?: () => Promise<{ data: unknown; error: unknown }>;
}): ObservabilityProbeClient {
  const session =
    overrides.session === undefined ? { user: { id: "local" } } : overrides.session;
  return {
    auth: {
      getSession: vi.fn(() =>
        Promise.resolve({
          data: { session },
          error: overrides.sessionError ?? null,
        }),
      ),
    },
    rpc: vi.fn(
      overrides.rpc ??
        (() =>
          Promise.resolve({
            data: overrides.rpcData ?? 0,
            error: overrides.rpcError ?? null,
          })),
    ),
  };
}

describe("local observability probes", () => {
  it("reports ok with only redacted log fields", async () => {
    const run = await runLocalObservability(fakeClient({}), { nowIso: now });
    expect(run.snapshot.overall).toBe("ok");
    expect(run.alerts).toEqual([]);
    expect(run.logEvents).toHaveLength(2);
    for (const event of run.logEvents) {
      expect(event).toMatchObject({
        level: "info",
        route: "/admin/health",
        errorCode: null,
      });
      expect(event.correlationId).toMatch(/^[0-9a-f-]{36}$/);
    }
    expect(JSON.stringify(run.logEvents)).not.toContain("local");
  });

  it("marks a missing session and raises a critical auth alert", async () => {
    const run = await runLocalObservability(fakeClient({ session: null }), {
      nowIso: now,
    });
    expect(run.snapshot.overall).toBe("unavailable");
    expect(run.snapshot.dependencies[0]).toMatchObject({
      id: "auth",
      effectiveStatus: "unavailable",
      reasonCode: "auth_failed",
    });
    expect(run.alerts).toEqual([
      { rule: "required_unavailable", severity: "critical", dependencyId: "auth" },
    ]);
    expect(run.logEvents[0]?.level).toBe("error");
    expect(run.logEvents[0]?.errorCode).toBe("auth_failed");
  });

  it("maps a forbidden data RPC to a safe auth reason", async () => {
    const run = await runLocalObservability(
      fakeClient({
        rpcError: { code: "42501", message: "permission denied for table secret" },
      }),
      { nowIso: now },
    );
    expect(run.snapshot.overall).toBe("unavailable");
    expect(run.snapshot.dependencies[1]?.reasonCode).toBe("auth_failed");
    expect(JSON.stringify(run.logEvents)).not.toContain("permission denied");
  });

  it("times out a hanging probe instead of waiting forever", async () => {
    const hanging: ObservabilityProbeClient = {
      auth: {
        getSession: () => Promise.resolve({ data: { session: {} }, error: null }),
      },
      rpc: () => new Promise(() => undefined),
    };
    const run = await runLocalObservability(hanging, { timeoutMs: 20, nowIso: now });
    expect(run.snapshot.dependencies[1]).toMatchObject({
      id: "data",
      effectiveStatus: "unavailable",
      reasonCode: "timeout",
    });
    expect(run.logEvents[1]?.errorCode).toBe("timeout");
  });

  it("treats an unexpected data shape as limited, not healthy", async () => {
    const run = await runLocalObservability(fakeClient({ rpcData: "not-a-number" }), {
      nowIso: now,
    });
    expect(run.snapshot.overall).toBe("degraded");
    expect(run.snapshot.dependencies[1]).toMatchObject({
      id: "data",
      effectiveStatus: "degraded",
      reasonCode: "data_failed",
    });
  });

  it("keeps unconfigured external providers neutral", async () => {
    const run = await runLocalObservability(fakeClient({}), { nowIso: now });
    const optional = run.snapshot.dependencies.filter(
      (dependency) => !dependency.required,
    );
    expect(optional.map((dependency) => dependency.id)).toEqual([
      "notifications",
      "payment",
      "delivery",
    ]);
    expect(
      optional.every(
        (dependency) =>
          dependency.effectiveStatus === "not_configured" &&
          dependency.reasonCode === "provider_not_configured",
      ),
    ).toBe(true);
    expect(run.alerts).toEqual([]);
  });

  it("re-derives freshness from stored observations without another probe", async () => {
    const client = fakeClient({});
    const run = await runLocalObservability(client, { nowIso: now });
    expect(run.snapshot.overall).toBe("ok");

    const observedAt = run.observations[0]!.observedAt;
    const later = new Date(Date.parse(observedAt) + 6 * 60_000).toISOString();
    const next = reevaluateObservability(run, later);

    expect(next.snapshot.overall).toBe("degraded");
    expect(next.alerts.map((alert) => alert.rule)).toEqual([
      "observation_stale",
      "observation_stale",
    ]);
    // Configuration declarations do not expire with the clock.
    const optional = next.snapshot.dependencies.filter(
      (dependency) => !dependency.required,
    );
    expect(optional.map((dependency) => dependency.id)).toEqual([
      "notifications",
      "payment",
      "delivery",
    ]);
    expect(
      optional.every(
        (dependency) =>
          dependency.effectiveStatus === "not_configured" && !dependency.stale,
      ),
    ).toBe(true);
    // reevaluateObservability takes no client, so it cannot probe again.
    expect(run.logEvents).toHaveLength(2);
  });

  it("treats a stale snapshot as unknown at read time", async () => {
    const staleNow = new Date(Date.now() + 10 * 60_000).toISOString();
    const run = await runLocalObservability(fakeClient({}), { nowIso: staleNow });
    expect(run.snapshot.overall).toBe("degraded");
    expect(run.alerts.map((alert) => alert.rule)).toEqual([
      "observation_stale",
      "observation_stale",
    ]);
  });
});
