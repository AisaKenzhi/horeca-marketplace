// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppProvider } from "@/app/store";
import type { Database } from "@/data/supabase/database.types";
import type { ObservabilityRun } from "@/data/observability";
import {
  deriveReadiness,
  evaluateAlerts,
  sanitizeLogEvent,
  type DependencyObservation,
} from "@/domain/observability";
import { AdminHealthPage } from "./AdminHealthPage";

const now = new Date().toISOString();
const correlationId = "5f2b1c7a-6d0e-4c1e-9a1f-2b3c4d5e6f70";

const client = createClient<Database>(
  "http://observability.test",
  "local-publishable-key",
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);

function observation(
  overrides: Partial<DependencyObservation> = {},
): DependencyObservation {
  return {
    id: "auth",
    status: "ok",
    observedAt: now,
    latencyMs: 8,
    reasonCode: "none",
    required: true,
    ...overrides,
  };
}

function defaultObservations(): readonly DependencyObservation[] {
  return [
    observation(),
    observation({ id: "data", latencyMs: 15 }),
    observation({
      id: "notifications",
      status: "not_configured",
      reasonCode: "provider_not_configured",
      required: false,
      latencyMs: null,
    }),
    observation({
      id: "payment",
      status: "not_configured",
      reasonCode: "provider_not_configured",
      required: false,
      latencyMs: null,
    }),
    observation({
      id: "delivery",
      status: "not_configured",
      reasonCode: "provider_not_configured",
      required: false,
      latencyMs: null,
    }),
  ];
}

function makeRun(
  observations: readonly DependencyObservation[] = defaultObservations(),
): ObservabilityRun {
  const snapshot = deriveReadiness(observations, now);
  const accepted = sanitizeLogEvent({
    level: "info",
    event: "health.auth",
    correlationId,
    route: "/admin/health",
    errorCode: null,
    durationMs: 8,
    email: "buyer@example.test",
    token: "sb_secret_never_show",
  });
  if (!accepted.ok) throw new Error("fixture rejected");
  return {
    observations,
    required: ["auth", "data"],
    snapshot,
    alerts: evaluateAlerts(snapshot),
    logEvents: [accepted.event],
  };
}

function renderPage(run: () => Promise<ObservabilityRun>): ReturnType<typeof render> {
  return render(
    <AppProvider>
      <AdminHealthPage client={client} run={run} />
    </AppProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AdminHealthPage", () => {
  it("shows local readiness and only allow-listed log fields", async () => {
    const run = vi.fn(() => Promise.resolve(makeRun()));
    renderPage(run);

    expect(await screen.findByRole("heading", { name: "Наблюдаемость" })).toBeVisible();
    expect(screen.getAllByText("В норме").length).toBeGreaterThan(0);
    expect(screen.getByText("Локальных предупреждений нет.")).toBeVisible();
    expect(screen.getByText(/Внешний мониторинг/)).toBeVisible();
    expect(screen.getByText(/8 мс/)).toBeVisible();

    const log = screen.getByLabelText("Редактированные события локального журнала");
    expect(log).toHaveTextContent("health.auth");
    expect(log).toHaveTextContent(correlationId);
    expect(log).not.toHaveTextContent("buyer@example.test");
    expect(log).not.toHaveTextContent("sb_secret_never_show");
    expect(log).toHaveTextContent('"droppedKeys":["email","token"]');
  });

  it("surfaces an unavailable dependency with a critical local alert", async () => {
    const run = vi.fn(() =>
      Promise.resolve(
        makeRun([
          observation(),
          observation({
            id: "data",
            status: "unavailable",
            reasonCode: "data_failed",
            latencyMs: 20,
          }),
        ]),
      ),
    );
    renderPage(run);

    expect((await screen.findAllByText("Недоступно")).length).toBeGreaterThan(0);
    expect(screen.getByText("Критично")).toBeVisible();
    expect(screen.getByText("Обязательный сервис недоступен")).toBeVisible();
    expect(screen.getByText("Локальный запрос данных не выполнен")).toBeVisible();
  });

  it("rehearses an auth failure without leaking the session or email", async () => {
    const run = vi.fn(() =>
      Promise.resolve(
        makeRun([
          observation({
            id: "auth",
            status: "unavailable",
            reasonCode: "auth_failed",
            latencyMs: 3,
          }),
          observation({ id: "data" }),
        ]),
      ),
    );
    renderPage(run);

    expect(await screen.findByText("Сессия недействительна")).toBeVisible();
    expect(screen.getByText("Критично")).toBeVisible();
  });

  it("rechecks on demand and reports a safe error instead of raw text", async () => {
    const user = userEvent.setup();
    const run = vi
      .fn<() => Promise<ObservabilityRun>>()
      .mockResolvedValueOnce(makeRun())
      .mockRejectedValueOnce(new Error("permission denied for table secrets"));
    renderPage(run);

    await screen.findByText("Локальных предупреждений нет.");
    await user.click(screen.getByRole("button", { name: "Перепроверить" }));

    expect(run).toHaveBeenCalledTimes(2);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Не удалось выполнить локальную проверку/);
    expect(alert).not.toHaveTextContent("permission denied");
    expect(alert).not.toHaveTextContent("secrets");
  });

  it("marks stale observations instead of showing them as current", async () => {
    const stale = new Date(Date.parse(now) - 10 * 60_000).toISOString();
    const run = vi.fn(() =>
      Promise.resolve(
        makeRun([
          observation({ observedAt: stale }),
          observation({ id: "data", observedAt: stale }),
        ]),
      ),
    );
    renderPage(run);

    await waitFor(() =>
      expect(screen.getAllByText(/устарело/).length).toBeGreaterThan(0),
    );
    expect(screen.getAllByText("Внимание").length).toBeGreaterThan(0);
  });

  it("expires a healthy snapshot on the clock without a new probe", async () => {
    vi.useFakeTimers({
      now: new Date(now),
      shouldAdvanceTime: true,
    });
    const collected = new Date().toISOString();
    const run = vi.fn(() =>
      Promise.resolve(
        makeRun(
          defaultObservations().map((entry) =>
            entry.id === "auth" || entry.id === "data"
              ? { ...entry, observedAt: collected }
              : entry,
          ),
        ),
      ),
    );
    renderPage(run);

    expect(await screen.findByText("Локальных предупреждений нет.")).toBeVisible();

    // Six minutes pass on an open screen; no click, no second probe.
    vi.setSystemTime(new Date(Date.parse(collected) + 6 * 60_000));
    act(() => {
      vi.advanceTimersByTime(6 * 60_000);
    });

    await waitFor(() =>
      expect(screen.getAllByText(/устарело/).length).toBeGreaterThan(0),
    );
    expect(screen.getAllByText("Внимание").length).toBeGreaterThan(0);
    // The probe results expired; the configuration declarations did not.
    expect(screen.getAllByText("Не подключено")).toHaveLength(3);
    expect(screen.getAllByText("Нет свежих данных")).toHaveLength(2);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
