/**
 * REL-OBS-01 — local observability contract (pure domain).
 *
 * No monitoring, alerting or log sink is connected. This module only defines
 * what a local health snapshot, a redacted log event and a local alert would
 * look like, so the same rules can be tested before any external provider is
 * chosen. It never performs I/O and never accepts free text, payloads, email
 * addresses or tokens.
 */

export type DependencyId = "auth" | "data" | "notifications" | "payment" | "delivery";

export type DependencyStatus =
  "ok" | "degraded" | "unavailable" | "not_configured" | "unknown";

/** Safe, finite reason codes; never a raw server message. */
export type ReasonCode =
  | "none"
  | "timeout"
  | "auth_failed"
  | "data_failed"
  | "rate_limited"
  | "provider_not_configured"
  | "stale_observation"
  | "unknown_error";

export type OverallState = "ok" | "degraded" | "unavailable" | "unknown";

export interface DependencyObservation {
  readonly id: DependencyId;
  readonly status: DependencyStatus;
  readonly observedAt: string;
  readonly latencyMs: number | null;
  readonly reasonCode: ReasonCode;
  /** Optional dependencies describe the local contour and never page anyone. */
  readonly required: boolean;
}

export interface EffectiveObservation extends DependencyObservation {
  readonly effectiveStatus: DependencyStatus;
  readonly stale: boolean;
}

export interface ReadinessSnapshot {
  readonly overall: OverallState;
  readonly observedAt: string;
  readonly dependencies: readonly EffectiveObservation[];
}

export type AlertRule =
  "required_unavailable" | "required_degraded" | "observation_stale";

export interface ObservabilityAlert {
  readonly rule: AlertRule;
  readonly severity: "critical" | "warning";
  readonly dependencyId: DependencyId;
}

/** An observation older than this is not presented as current. */
export const STALE_AFTER_MS = 5 * 60_000;

const DEPENDENCY_IDS: readonly DependencyId[] = [
  "auth",
  "data",
  "notifications",
  "payment",
  "delivery",
];

const STATUSES: readonly DependencyStatus[] = [
  "ok",
  "degraded",
  "unavailable",
  "not_configured",
  "unknown",
];

const REASON_CODES: readonly ReasonCode[] = [
  "none",
  "timeout",
  "auth_failed",
  "data_failed",
  "rate_limited",
  "provider_not_configured",
  "stale_observation",
  "unknown_error",
];

function parseTimestamp(value: string): number | null {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * A stale `ok` is not current: it becomes `unknown` and raises a warning.
 * Missing required dependencies are also `unknown` instead of an optimistic
 * `ok`.
 */
export function deriveReadiness(
  observations: readonly DependencyObservation[],
  nowIso: string,
  required: readonly DependencyId[] = ["auth", "data"],
): ReadinessSnapshot {
  const now = parseTimestamp(nowIso);
  const byId = new Map<DependencyId, DependencyObservation>();
  for (const observation of observations) {
    if (!DEPENDENCY_IDS.includes(observation.id)) continue;
    if (!STATUSES.includes(observation.status)) continue;
    if (!REASON_CODES.includes(observation.reasonCode)) continue;
    byId.set(observation.id, observation);
  }

  const dependencies: EffectiveObservation[] = [];
  for (const id of required) {
    const observation = byId.get(id);
    if (!observation) {
      dependencies.push({
        id,
        status: "unknown",
        observedAt: nowIso,
        latencyMs: null,
        reasonCode: "data_failed",
        required: true,
        effectiveStatus: "unknown",
        stale: false,
      });
      continue;
    }
    dependencies.push(effective(observation, now));
  }
  for (const observation of byId.values()) {
    if (required.includes(observation.id)) continue;
    dependencies.push(effective(observation, now));
  }

  return {
    overall: overallState(dependencies),
    observedAt: nowIso,
    dependencies,
  };
}

function effective(
  observation: DependencyObservation,
  now: number | null,
): EffectiveObservation {
  const observed = parseTimestamp(observation.observedAt);
  // `not_configured` is a configuration declaration, not a probe result: it
  // states that a provider is absent and cannot expire with the clock.
  const stale =
    observation.status !== "not_configured" &&
    (now === null || observed === null || now - observed > STALE_AFTER_MS);
  return {
    ...observation,
    effectiveStatus: stale ? "unknown" : observation.status,
    stale,
  };
}

function overallState(dependencies: readonly EffectiveObservation[]): OverallState {
  const required = dependencies.filter((dependency) => dependency.required);
  if (required.some((dependency) => dependency.effectiveStatus === "unavailable")) {
    return "unavailable";
  }
  if (
    required.some(
      (dependency) =>
        dependency.effectiveStatus === "degraded" ||
        dependency.effectiveStatus === "unknown",
    )
  ) {
    return "degraded";
  }
  if (required.some((dependency) => dependency.effectiveStatus !== "ok")) {
    return "unknown";
  }
  return "ok";
}

/** Local alert descriptors only; no email, push, webhook or pager is sent. */
export function evaluateAlerts(
  snapshot: ReadinessSnapshot,
): readonly ObservabilityAlert[] {
  const alerts: ObservabilityAlert[] = [];
  for (const dependency of snapshot.dependencies) {
    if (!dependency.required) continue;
    if (dependency.stale) {
      alerts.push({
        rule: "observation_stale",
        severity: "warning",
        dependencyId: dependency.id,
      });
      continue;
    }
    if (dependency.effectiveStatus === "unavailable") {
      alerts.push({
        rule: "required_unavailable",
        severity: "critical",
        dependencyId: dependency.id,
      });
    } else if (
      dependency.effectiveStatus === "degraded" ||
      dependency.effectiveStatus === "unknown"
    ) {
      alerts.push({
        rule: "required_degraded",
        severity: "warning",
        dependencyId: dependency.id,
      });
    }
  }
  return alerts;
}

const LEVELS = ["info", "warn", "error"] as const;
export type LogLevel = (typeof LEVELS)[number];

/** Only these keys are copied into a log event; everything else is dropped. */
const ALLOWED_KEYS = [
  "level",
  "event",
  "correlationId",
  "route",
  "errorCode",
  "durationMs",
  "count",
] as const;

export interface RedactedLogEvent {
  readonly level: LogLevel;
  readonly event: string;
  readonly correlationId: string;
  readonly route: string | null;
  readonly errorCode: string | null;
  readonly durationMs: number | null;
  readonly count: number | null;
  /** Names, not values, of dropped keys. */
  readonly droppedKeys: readonly string[];
}

export interface LogRejection {
  readonly ok: false;
  readonly reason: "invalid_event" | "invalid_correlation_id" | "invalid_value";
  readonly droppedKeys: readonly string[];
}

export interface LogAcceptance {
  readonly ok: true;
  readonly event: RedactedLogEvent;
}

const EVENT_PATTERN = /^[a-z][a-z0-9_.-]{2,63}$/;
const ROUTE_PATTERN = /^(?:\/[a-z0-9/_-]{0,64}|#[a-z0-9-]{1,64})$/;
const ERROR_CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_]{1,31}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeString(value: unknown, pattern: RegExp): string | null {
  return typeof value === "string" && pattern.test(value) ? value : null;
}

function safeCounter(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null;
}

/**
 * Builds an allow-listed event. A caller that passes an email as `event`,
 * an unknown field such as `email`/`token`/`payload`, or an over-long string
 * gets a rejection or a dropped key; the value never reaches the output.
 */
export function sanitizeLogEvent(input: unknown): LogAcceptance | LogRejection {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, reason: "invalid_event", droppedKeys: [] };
  }
  const record = input as Record<string, unknown>;
  const droppedKeys = Object.keys(record)
    .filter((key) => !ALLOWED_KEYS.includes(key as (typeof ALLOWED_KEYS)[number]))
    .sort();

  const event = safeString(record.event, EVENT_PATTERN);
  if (!event) return { ok: false, reason: "invalid_event", droppedKeys };

  const correlationId = safeString(record.correlationId, UUID_PATTERN);
  if (!correlationId) {
    return { ok: false, reason: "invalid_correlation_id", droppedKeys };
  }

  const level = LEVELS.find((candidate) => candidate === record.level) ?? "info";
  const route =
    record.route === null || record.route === undefined
      ? null
      : safeString(record.route, ROUTE_PATTERN);
  const errorCode =
    record.errorCode === null || record.errorCode === undefined
      ? null
      : safeString(record.errorCode, ERROR_CODE_PATTERN);
  const durationMs = safeCounter(record.durationMs);
  const count = safeCounter(record.count);

  if (
    (record.route !== null && record.route !== undefined && route === null) ||
    (record.errorCode !== null && record.errorCode !== undefined && errorCode === null) ||
    (record.durationMs !== null &&
      record.durationMs !== undefined &&
      durationMs === null) ||
    (record.count !== null && record.count !== undefined && count === null)
  ) {
    return { ok: false, reason: "invalid_value", droppedKeys };
  }

  return {
    ok: true,
    event: {
      level,
      event,
      correlationId,
      route,
      errorCode,
      durationMs,
      count,
      droppedKeys,
    },
  };
}

/** Correlation id for one local request; never derived from personal data. */
export function newCorrelationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Deterministic fallback for old runtimes: still random, never PII.
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}

export const DEPENDENCY_LABELS: Readonly<Record<DependencyId, string>> = {
  auth: "Вход и сессия",
  data: "Локальные данные",
  notifications: "Локальные уведомления",
  payment: "Платёжный провайдер",
  delivery: "Доставка",
};

export const STATUS_LABELS: Readonly<Record<DependencyStatus, string>> = {
  ok: "В норме",
  degraded: "Ограничено",
  unavailable: "Недоступно",
  not_configured: "Не подключено",
  unknown: "Нет свежих данных",
};

export const OVERALL_LABELS: Readonly<Record<OverallState, string>> = {
  ok: "В норме",
  degraded: "Ограничено",
  unavailable: "Недоступно",
  unknown: "Неизвестно",
};

export const REASON_LABELS: Readonly<Record<ReasonCode, string>> = {
  none: "—",
  timeout: "Тайм-аут локального вызова",
  auth_failed: "Сессия недействительна",
  data_failed: "Локальный запрос данных не выполнен",
  rate_limited: "Превышен локальный лимит",
  provider_not_configured: "Внешний канал не подключён",
  stale_observation: "Наблюдение устарело",
  unknown_error: "Неизвестная локальная ошибка",
};

export const ALERT_LABELS: Readonly<Record<AlertRule, string>> = {
  required_unavailable: "Обязательный сервис недоступен",
  required_degraded: "Обязательный сервис ограничен",
  observation_stale: "Наблюдение устарело",
};
