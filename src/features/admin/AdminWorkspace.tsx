/**
 * Local platform-admin workspace.
 *
 * Access is decided only by the trusted `is_platform_moderator` RPC through the
 * moderation adapter. No client flag, user metadata, URL value or demo persona
 * can open this workspace. Sections are read-only except the moderation
 * decision RPC and the append-only local support-case RPCs, which keep their
 * own server-side role, reason and version checks. No section can widen the
 * server-side reach of the acting account.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Link, Route, Routes } from "react-router-dom";
import {
  Button,
  ButtonLink,
  EmptyState,
  Notice,
  PageHeader,
} from "@/components/primitives";
import {
  moderationAdapter,
  moderationErrorMessage,
  type ModerationAdapter,
} from "@/data/supabase/moderation";
import {
  supportCasesAdapter,
  type SupportCasesAdapter,
} from "@/data/supabase/supportCases";
import type { WorkspaceClient } from "@/data/supabase/workspace";
import { workspaceErrorMessage } from "@/data/supabase/workspace";
import { AdminCatalogPage } from "./AdminCatalogPage";
import { AdminCaseDetail } from "./AdminCaseDetail";
import { AdminCasesPage } from "./AdminCasesPage";
import { AdminGatesPage } from "./AdminGatesPage";
import { AdminHealthPage } from "./AdminHealthPage";
import { AdminModerationDetail } from "./AdminModeration";
import { AdminNotificationsPage } from "./AdminNotificationsPage";
import { AdminOrganizationsPage } from "./AdminOrganizationsPage";
import { AdminOverviewPage } from "./AdminOverviewPage";
import { AdminRequestsPage } from "./AdminRequestsPage";
import {
  loadAdminOverview,
  type AdminOverview,
  type AdminOverviewLoader,
} from "./adminOverview";
import type { AdminPageData } from "./adminTypes";

export interface AdminWorkspaceProps {
  readonly client: WorkspaceClient;
  readonly moderation?: ModerationAdapter;
  readonly cases?: SupportCasesAdapter;
  readonly loadOverview?: AdminOverviewLoader;
  /** Injected demo clock, so freshness is deterministic in tests. */
  readonly nowIso?: string;
}

export function AdminWorkspace({
  client,
  moderation = moderationAdapter,
  cases = supportCasesAdapter,
  loadOverview = loadAdminOverview,
  nowIso = new Date().toISOString(),
}: AdminWorkspaceProps): ReactNode {
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [gateError, setGateError] = useState("");
  const [gateKey, setGateKey] = useState(0);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewError, setOverviewError] = useState("");
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewKey, setOverviewKey] = useState(0);

  useEffect(() => {
    let active = true;
    setVerdict(null);
    setGateError("");
    setOverview(null);
    void moderation
      .isModerator(client)
      .then((allowed) => {
        if (active) setVerdict(allowed);
      })
      .catch((caught: unknown) => {
        if (active) {
          setVerdict(false);
          setGateError(moderationErrorMessage(caught));
        }
      });
    return () => {
      active = false;
    };
  }, [client, moderation, gateKey]);

  useEffect(() => {
    if (verdict !== true) return;
    let active = true;
    setOverviewLoading(true);
    setOverviewError("");
    void loadOverview(client)
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((caught: unknown) => {
        if (active) {
          setOverview(null);
          setOverviewError(workspaceErrorMessage(caught));
        }
      })
      .finally(() => {
        if (active) setOverviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [client, loadOverview, verdict, overviewKey]);

  if (gateError) {
    return (
      <div className="stack">
        <PageHeader
          eyebrow="Администратор · локальный контур"
          title="Панель платформы"
          description="Доступ выдаётся только доверенной серверной ролью модератора."
        />
        <Notice tone="danger">
          <span role="alert">{gateError}</span>
        </Notice>
        <div className="action-row">
          <Button onClick={() => setGateKey((value) => value + 1)}>
            Повторить проверку полномочий
          </Button>
          <ButtonLink to="/" variant="ghost">
            На главную
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (verdict === false) {
    return (
      <div className="stack">
        <PageHeader
          eyebrow="Администратор · локальный контур"
          title="Панель платформы"
          description="Доступ выдаётся только доверенной серверной ролью модератора."
        />
        <Notice tone="warn">
          Доступ к панели платформы ограничен: у этой учётной записи нет доверенной роли
          модератора. Клиентские флаги, metadata и демо-персоны полномочий не выдают.
        </Notice>
        <Link to="/" className="textlink">
          Вернуться на главную →
        </Link>
      </div>
    );
  }

  if (verdict === null) {
    return (
      <div className="stack">
        <PageHeader eyebrow="Администратор · локальный контур" title="Панель платформы" />
        <p className="loading" role="status">
          Проверяем полномочия администратора…
        </p>
      </div>
    );
  }

  const data: AdminPageData = {
    overview,
    loading: overviewLoading,
    error: overviewError,
    onRetry: () => setOverviewKey((value) => value + 1),
  };

  return (
    <Routes>
      <Route
        index
        element={
          <AdminOverviewPage data={data} client={client} moderation={moderation} />
        }
      />
      <Route path="organizations" element={<AdminOrganizationsPage data={data} />} />
      <Route path="catalog" element={<AdminCatalogPage data={data} nowIso={nowIso} />} />
      <Route path="requests" element={<AdminRequestsPage data={data} />} />
      <Route path="cases" element={<AdminCasesPage client={client} adapter={cases} />} />
      <Route
        path="cases/:caseId"
        element={<AdminCaseDetail client={client} adapter={cases} />}
      />
      <Route path="gates" element={<AdminGatesPage />} />
      <Route path="health" element={<AdminHealthPage client={client} />} />
      <Route path="notifications" element={<AdminNotificationsPage client={client} />} />
      <Route
        path="moderation/:organizationId"
        element={<AdminModerationDetail client={client} adapter={moderation} />}
      />
      <Route
        path="*"
        element={
          <div className="stack">
            <PageHeader
              eyebrow="Администратор · локальный контур"
              title="Раздел не найден"
              description="Такого раздела админ-панели нет в локальном демо."
            />
            <EmptyState
              message="Раздел не найден."
              action={
                <ButtonLink to="/admin" variant="primary">
                  К обзору платформы
                </ButtonLink>
              }
            />
          </div>
        }
      />
    </Routes>
  );
}
