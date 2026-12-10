/**
 * REL-OBS-01 — local probes for the readiness screen.
 *
 * These probes call only the local auth session and one local RPC. They are a
 * reachability check from this browser session to the local contour: there is
 * no hosted health endpoint, no metrics backend and no alert channel.
 */
import {
  deriveReadiness,
  evaluateAlerts,
  newCorrelationId,
  sanitizeLogEvent,
  type DependencyId,
  type DependencyObservation,
  type ObservabilityAlert,
  type ReadinessSnapshot,
  type ReasonCode,
  type RedactedLogEvent,
} from "@/domain/observability";
import type { WorkspaceClient } from "./supabase/workspace";

export interface ObservabilityProbeClient {
  readonly auth: {
    getSession(): Promise<{
      readonly data: { readonly session: unknown };
      readonly error: unknown;
    }>;
  };
  rpc(): Promise<{ readonly data: unknown; readonly error: unknown }>;
}

export interface ObservabilityRun {
  /** Raw observations kept so the screen can re-derive freshness later. */
  readonly observations: readonly DependencyObservation[];
  readonly required: readonly DependencyId[];
  /** Snapshot and alerts as computed at collection time. */
  readonly snapshot: ReadinessSnapshot;
  readonly alerts: readonly ObservabilityAlert[];
  /** Sanitised, bounded sample for the local log preview. */
  readonly logEvents: readonly RedactedLogEvent[];
}

const PROBE_TIMEOUT_MS = 4_000;

class ProbeTimeout extends Error {
  constructor() {
    super("probe_timeout");
    this.name = "ProbeTimeout";
  }
}

function raceTimeout<T>(task: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ProbeTimeout()), timeoutMs);
  });
  return Promise.race([task, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  return typeof (error as { code?: unknown }).code === "string"
    ? (error as { code: string }).code
    : null;
}

function reasonFor(error: unknown, fallback: ReasonCode): ReasonCode {
  if (error instanceof ProbeTimeout) return "timeout";
  const code = errorCode(error);
  if (code === "42501" || code === "PGRST301") return "auth_failed";
  if (code === "429" || code === "PGRST117") return "rate_limited";
  return fallback;
}

async function probeAuth(
  client: ObservabilityProbeClient,
  timeoutMs: number,
  observedAt: string,
): Promise<{ observation: DependencyObservation; log: RedactedLogEvent }> {
  const started = Date.now();
  const correlationId = newCorrelationId();
  const build = (
    status: "ok" | "unavailable",
    reasonCode: ReasonCode,
  ): { observation: DependencyObservation; log: RedactedLogEvent } => {
    const observation: DependencyObservation = {
      id: "auth",
      status,
      observedAt,
      latencyMs: Date.now() - started,
      reasonCode,
      required: true,
    };
    return { observation, log: logFor(observation, correlationId, started) };
  };
  try {
    const { data, error } = await raceTimeout(client.auth.getSession(), timeoutMs);
    if (error !== null) return build("unavailable", reasonFor(error, "auth_failed"));
    if (!data.session) return build("unavailable", "auth_failed");
    return build("ok", "none");
  } catch (caught: unknown) {
    return build("unavailable", reasonFor(caught, "auth_failed"));
  }
}

async function probeData(
  client: ObservabilityProbeClient,
  timeoutMs: number,
  observedAt: string,
): Promise<{ observation: DependencyObservation; log: RedactedLogEvent }> {
  const started = Date.now();
  const correlationId = newCorrelationId();
  const build = (
    status: "ok" | "degraded" | "unavailable",
    reasonCode: ReasonCode,
  ): { observation: DependencyObservation; log: RedactedLogEvent } => {
    const observation: DependencyObservation = {
      id: "data",
      status,
      observedAt,
      latencyMs: Date.now() - started,
      reasonCode,
      required: true,
    };
    return { observation, log: logFor(observation, correlationId, started) };
  };
  try {
    const { data, error } = await raceTimeout(client.rpc(), timeoutMs);
    if (error !== null) return build("unavailable", reasonFor(error, "data_failed"));
    if (typeof data !== "number" || !Number.isSafeInteger(data) || data < 0) {
      return build("degraded", "data_failed");
    }
    return build("ok", "none");
  } catch (caught: unknown) {
    return build("unavailable", reasonFor(caught, "data_failed"));
  }
}

function logFor(
  observation: DependencyObservation,
  correlationId: string,
  started: number,
): RedactedLogEvent {
  const level =
    observation.status === "ok"
      ? "info"
      : observation.status === "degraded"
        ? "warn"
        : "error";
  const result = sanitizeLogEvent({
    level,
    event: `health.${observation.id}`,
    correlationId,
    route: "/admin/health",
    errorCode: observation.reasonCode === "none" ? null : observation.reasonCode,
    durationMs: Date.now() - started,
  });
  if (!result.ok) {
    // The allow-list is fixed, so this is a programming error rather than
    // something to log with the untrusted payload.
    return {
      level: "error",
      event: "health.log_rejected",
      correlationId,
      route: "/admin/health",
      errorCode: null,
      durationMs: null,
      count: null,
      droppedKeys: result.droppedKeys,
    };
  }
  return result.event;
}

function optionalDependency(
  id: DependencyId,
  reasonCode: ReasonCode,
  observedAt: string,
): DependencyObservation {
  return {
    id,
    status: "not_configured",
    observedAt,
    latencyMs: null,
    reasonCode,
    required: false,
  };
}

function probeUnreadCount(
  client: WorkspaceClient,
): Promise<{ data: unknown; error: unknown }> {
  return Promise.resolve(client.rpc("my_notification_unread_count")).then(
    (result) => ({ data: result.data, error: result.error }),
    (cause: unknown) => ({ data: null, error: cause }),
  );
}

/** Adapts the Supabase client to the small probe interface used by the tests. */
export function workspaceProbeClient(client: WorkspaceClient): ObservabilityProbeClient {
  return {
    auth: { getSession: () => client.auth.getSession() },
    rpc: () => probeUnreadCount(client),
  };
}

/** Runs the local probes and returns a redacted sample plus local alerts. */
export async function runLocalObservability(
  client: ObservabilityProbeClient,
  options: { readonly timeoutMs?: number; readonly nowIso?: string } = {},
): Promise<ObservabilityRun> {
  const timeoutMs = options.timeoutMs ?? PROBE_TIMEOUT_MS;
  const observedAt = new Date().toISOString();
  const [auth, data] = await Promise.all([
    probeAuth(client, timeoutMs, observedAt),
    probeData(client, timeoutMs, observedAt),
  ]);
  const observations: DependencyObservation[] = [
    auth.observation,
    data.observation,
    optionalDependency("notifications", "provider_not_configured", observedAt),
    optionalDependency("payment", "provider_not_configured", observedAt),
    optionalDependency("delivery", "provider_not_configured", observedAt),
  ];
  const nowIso = options.nowIso ?? observedAt;
  const required: readonly DependencyId[] = ["auth", "data"];
  const snapshot = deriveReadiness(observations, nowIso, required);
  return {
    observations,
    required,
    snapshot,
    alerts: evaluateAlerts(snapshot),
    logEvents: [auth.log, data.log],
  };
}

/**
 * Re-derives freshness from the stored observations at a later clock time,
 * without another probe. An open screen must not keep a stale `ok` green: after
 * five minutes the same observations become `unknown` and raise a warning.
 */
export function reevaluateObservability(
  run: ObservabilityRun,
  nowIso: string,
): { snapshot: ReadinessSnapshot; alerts: readonly ObservabilityAlert[] } {
  const snapshot = deriveReadiness(run.observations, nowIso, run.required);
  return { snapshot, alerts: evaluateAlerts(snapshot) };
}

/** Default adapter used by the admin screen. */
export const localObservability = {
  run(
    client: WorkspaceClient,
    options?: { readonly timeoutMs?: number; readonly nowIso?: string },
  ): Promise<ObservabilityRun> {
    return runLocalObservability(workspaceProbeClient(client), options);
  },
};
