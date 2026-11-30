/**
 * Local platform-admin screen.
 *
 * Access is decided only by the trusted `is_platform_moderator` RPC through the
 * moderation adapter. No client flag, user metadata, URL value or demo persona
 * can open this screen. The overview is strictly read-only and shows only rows
 * the database RLS policies already expose to the acting user.
 */
import { useEffect, useState, type ReactNode } from "react";
import { EmptyState, ErrorState, Notice, StatusPill } from "@/components/primitives";
import {
  moderationAdapter,
  moderationErrorMessage,
  type ModerationAdapter,
} from "@/data/supabase/moderation";
import type { WorkspaceClient, WorkspaceSnapshot } from "@/data/supabase/workspace";
import { workspaceErrorMessage } from "@/data/supabase/workspace";
import { membershipRoleLabel } from "@/features/account/roleLabels";
import { OperatorModerationPanel } from "@/features/account/OperatorModerationPanel";
import {
  loadAdminOverview,
  type AdminOverview,
  type AdminOverviewLoader,
} from "./adminOverview";

export interface AdminWorkspaceProps {
  readonly client: WorkspaceClient;
  readonly moderation?: ModerationAdapter;
  readonly loadOverview?: AdminOverviewLoader;
}

export function AdminWorkspace({
  client,
  moderation = moderationAdapter,
  loadOverview = loadAdminOverview,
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

  if (verdict === false && !gateError) return null;

  if (gateError) {
    return (
      <main className="account-page">
        <section className="card account-section" aria-labelledby="admin-access-title">
          <h1 id="admin-access-title" className="card-title">
            Панель платформы
          </h1>
          <ErrorState message={gateError} />
          <button
            className="btn"
            type="button"
            onClick={() => setGateKey((value) => value + 1)}
          >
            Повторить проверку полномочий
          </button>
        </section>
      </main>
    );
  }

  if (verdict === null) {
    return (
      <main className="account-page">
        <p className="loading" role="status">
          Проверяем полномочия администратора…
        </p>
      </main>
    );
  }

  const snapshot = overview?.snapshot;
  const requests = overview?.requests ?? [];

  return (
    <main className="account-page account-page-wide">
      <header className="account-header">
        <div>
          <p className="eyebrow">Локальный прототип · доверенная серверная роль</p>
          <h1 id="admin-title">Панель платформы</h1>
          <p className="muted">
            Доступ подтверждён серверной ролью модератора через RPC. Клиентские флаги,
            metadata и демо-персоны полномочия не выдают.
          </p>
        </div>
        <StatusPill label="Локальный контур" tone="info" />
      </header>

      <Notice tone="warn">
        Это административный срез локального прототипа на синтетических данных. Он не
        создаёт реальные заказы, оплаты, доставку, приглашения и не меняет роли; при
        отсутствии локального Supabase список будет пустым.
      </Notice>

      {overviewLoading ? (
        <p className="loading" role="status">
          Загружаем доступные данные…
        </p>
      ) : null}
      {overviewError ? (
        <section
          className="card account-section"
          aria-labelledby="admin-load-error-title"
        >
          <h2 id="admin-load-error-title" className="card-title">
            Обзор недоступен
          </h2>
          <ErrorState message={overviewError} />
          <button
            className="btn"
            type="button"
            onClick={() => setOverviewKey((value) => value + 1)}
          >
            Повторить загрузку
          </button>
        </section>
      ) : null}

      <OverviewSection snapshot={snapshot} />

      <OperatorModerationPanel client={client} adapter={moderation} />

      <RequestsSection
        requests={requests}
        partial={overview?.requestsPartial ?? false}
        loaded={overview !== null}
      />

      <SystemSection snapshot={snapshot} requestCount={requests.length} />
    </main>
  );
}

function OverviewSection({
  snapshot,
}: {
  readonly snapshot: WorkspaceSnapshot | undefined;
}): ReactNode {
  const organizations = snapshot?.organizations ?? [];

  return (
    <section className="card account-section" aria-labelledby="admin-overview-title">
      <div className="account-section-heading">
        <div>
          <h2 id="admin-overview-title" className="card-title">
            Организации и роли
          </h2>
          <p className="small muted">
            Только чтение. Список ограничен RLS: видны лишь организации, в которых у
            текущей учётной записи есть членство.
          </p>
        </div>
        <StatusPill label="read-only" tone="neutral" />
      </div>
      {snapshot === undefined ? (
        <p className="empty" role="status">
          Данные ещё не загружены.
        </p>
      ) : organizations.length === 0 ? (
        <EmptyState message="Доступных организаций нет." />
      ) : (
        <table className="table">
          <caption className="sr-only">Организации и роли текущего пользователя</caption>
          <thead>
            <tr>
              <th scope="col">Организация</th>
              <th scope="col">Тип</th>
              <th scope="col">Моя роль</th>
            </tr>
          </thead>
          <tbody>
            {organizations.map((organization) => (
              <tr key={organization.id}>
                <td data-label="Организация">{organization.name}</td>
                <td data-label="Тип">
                  {organization.organization_type === "buyer"
                    ? "Покупатель"
                    : "Поставщик"}
                </td>
                <td data-label="Моя роль">{membershipRoleLabel(organization.role)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="small muted">
        Пользователи: доступны только собственные membership-записи (
        {organizations.length}); чужие email и роли этим экраном не запрашиваются.
        Приглашения и смена ролей выполняются только в кабинете организации.
      </p>
    </section>
  );
}

function RequestsSection({
  requests,
  partial,
  loaded,
}: {
  readonly requests: AdminOverview["requests"];
  readonly partial: boolean;
  readonly loaded: boolean;
}): ReactNode {
  const lines = requests.reduce((total, request) => total + request.lineCount, 0);

  return (
    <section className="card account-section" aria-labelledby="admin-requests-title">
      <div className="account-section-heading">
        <div>
          <h2 id="admin-requests-title" className="card-title">
            Запросы и аудит
          </h2>
          <p className="small muted">Только чтение на основе строк, видимых через RLS.</p>
        </div>
        <StatusPill label="read-only" tone="neutral" />
      </div>
      {partial ? (
        <Notice tone="warn">
          Часть списков запросов недоступна. Показаны только прочитанные данные.
        </Notice>
      ) : null}
      {!loaded ? (
        <p className="empty" role="status">
          Данные ещё не загружены.
        </p>
      ) : requests.length === 0 ? (
        <EmptyState message="Видимых запросов нет." />
      ) : (
        <>
          <table className="table">
            <caption className="sr-only">Видимые запросы на закупку</caption>
            <thead>
              <tr>
                <th scope="col">Организация</th>
                <th scope="col">Дата</th>
                <th scope="col">Статус</th>
                <th scope="col">Строк</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request, index) => (
                <tr key={`${request.submittedAt}-${index}`}>
                  <td data-label="Организация">{request.organizationName}</td>
                  <td data-label="Дата">
                    {new Date(request.submittedAt).toLocaleString("ru-KZ")}
                  </td>
                  <td data-label="Статус">{request.status}</td>
                  <td data-label="Строк">{request.lineCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted">Всего строк в видимых запросах: {lines}.</p>
        </>
      )}
      <Notice tone="warn">
        Запрос остаётся запросом: статус submitted не означает заказ, оплату, резерв или
        доставку. Полный аудит решений хранится в приватной append-only схеме; клиенту
        доступен только номер события после принятия решения модератором.
      </Notice>
    </section>
  );
}

function SystemSection({
  snapshot,
  requestCount,
}: {
  readonly snapshot: WorkspaceSnapshot | undefined;
  readonly requestCount: number;
}): ReactNode {
  const offers = snapshot?.offers ?? [];
  const profiles = snapshot?.supplierProfiles ?? [];
  const published = offers.filter((offer) => offer.is_published).length;

  return (
    <section className="card account-section" aria-labelledby="admin-system-title">
      <h2 id="admin-system-title" className="card-title">
        Состояние системы
      </h2>
      <p className="small muted">
        Счётчики по строкам, которые сервер уже вернул этому пользователю; это не
        глобальная телеметрия и не проверка hosted-окружения.
      </p>
      {snapshot === undefined ? (
        <EmptyState message="Состояние ещё не загружено." />
      ) : (
        <dl className="offer-grid">
          <div>
            <dt>Организации</dt>
            <dd>{snapshot.organizations.length}</dd>
          </div>
          <div>
            <dt>Точки покупателя</dt>
            <dd>{snapshot.locations.length}</dd>
          </div>
          <div>
            <dt>Профили поставщиков</dt>
            <dd>{profiles.length}</dd>
          </div>
          <div>
            <dt>Ожидают проверки</dt>
            <dd>
              {
                profiles.filter((profile) => profile.verification_status === "pending")
                  .length
              }
            </dd>
          </div>
          <div>
            <dt>Предложения</dt>
            <dd>{offers.length}</dd>
          </div>
          <div>
            <dt>Опубликовано</dt>
            <dd>{published}</dd>
          </div>
          <div>
            <dt>Видимые запросы</dt>
            <dd>{requestCount}</dd>
          </div>
        </dl>
      )}
      <Notice>
        Проверка подключения, алерты и резервные копии не подключены. Результат относится
        только к локальному прототипу, не к staging или production.
      </Notice>
    </section>
  );
}
