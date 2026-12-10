/**
 * SEC-PRIVACY-01 / ACC-DELETE-01 — local account privacy panel.
 *
 * The panel is a view over the request-scoped privacy RPCs. It never decides
 * access: the database checks the caller, the closed-account guard, the owner
 * role and the organization archive state. Here we only present the notice,
 * collect an explicit decision, and show the typed result or a safe message.
 *
 * Nothing leaves the local contour: export is rendered in the page, and there
 * is no email sending, no hosted database and no real personal data.
 */
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { MembershipRole } from "@/data/supabase/database.types";
import {
  archiveOrganization,
  closeMyAccount,
  exportMyData,
  listOrganizationMembers,
  loadPrivacyStatus,
  PRIVACY_NOTICE_VERSION,
  recordDataNoticeDecision,
  transferOrganizationOwnership,
  workspaceErrorMessage,
  type AccountClosureResult,
  type PrivacyDecision,
  type WorkspaceClient,
} from "@/data/supabase/workspace";

export interface PrivacyPanelOrganization {
  readonly id: string;
  readonly name: string;
  readonly role: MembershipRole;
  readonly archivedAt: string | null;
}

interface MemberOption {
  readonly userId: string;
  readonly email: string;
  readonly role: MembershipRole;
}

const CLOSURE_CONFIRMATION = "ЗАКРЫТЬ";

export function PrivacyPanel({
  client,
  userId,
  email,
  organization,
  onChanged,
}: {
  client: WorkspaceClient;
  userId: string;
  email: string;
  organization: PrivacyPanelOrganization | null;
  onChanged?: () => void;
}): ReactNode {
  const [status, setStatus] = useState<PrivacyDecision | null>(null);
  const [statusError, setStatusError] = useState("");
  const [statusVersion, setStatusVersion] = useState(0);
  const [acknowledged, setAcknowledged] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [exportedJson, setExportedJson] = useState("");
  const [members, setMembers] = useState<readonly MemberOption[]>([]);
  const [newOwnerId, setNewOwnerId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [archiveReason, setArchiveReason] = useState("");
  const [archiveConfirmed, setArchiveConfirmed] = useState(false);
  const [closureReason, setClosureReason] = useState("");
  const [closureConfirmation, setClosureConfirmation] = useState("");
  const [closure, setClosure] = useState<AccountClosureResult | null>(null);

  const isOwner = organization?.role === "owner";
  const archived = Boolean(organization?.archivedAt);
  const organizationId = organization?.id ?? null;

  useEffect(() => {
    let active = true;
    setStatusError("");
    loadPrivacyStatus(client)
      .then((value) => {
        if (!active) return;
        setStatus(value);
        setAcknowledged(value?.noticeAcknowledged === true);
        setConsent(value?.optionalContactConsent === true);
        if (value?.closed) {
          setClosure(
            (current) =>
              current ??
              (value.deletionMode
                ? {
                    mode: value.deletionMode,
                    archivedOrganizationIds: [],
                    anonymizedOrganizationIds: [],
                  }
                : null),
          );
        }
      })
      .catch((loadFailure: unknown) => {
        if (!active) return;
        setStatusError(workspaceErrorMessage(loadFailure));
      });
    return () => {
      active = false;
    };
  }, [client, statusVersion]);

  useEffect(() => {
    let active = true;
    if (!organizationId || !isOwner) {
      setMembers([]);
      return () => {
        active = false;
      };
    }
    listOrganizationMembers(client, organizationId)
      .then((rows) => {
        if (!active) return;
        setMembers(
          rows
            .filter((row) => row.user_id !== userId)
            .map((row) => ({ userId: row.user_id, email: row.email, role: row.role })),
        );
      })
      .catch(() => {
        if (!active) return;
        setMembers([]);
      });
    return () => {
      active = false;
    };
    // The organization object is rebuilt on each parent render, so the effect
    // keys on the stable fields to avoid refetching on identity changes.
  }, [client, organizationId, isOwner, archived, userId]);

  function refresh() {
    setStatusVersion((value) => value + 1);
    onChanged?.();
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (failure: unknown) {
      setError(workspaceErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  function saveDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!acknowledged) return;
    void run(async () => {
      await recordDataNoticeDecision(client, true, consent);
      setMessage("Решение по уведомлению сохранено отдельной записью.");
      refresh();
    });
  }

  function exportData() {
    void run(async () => {
      const data = await exportMyData(client);
      const json = JSON.stringify(data, null, 2);
      setExportedJson(json);
      setMessage("Экспорт готов: данные показаны ниже.");
      refresh();
      if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "aspazo-my-data.json";
        anchor.click();
        URL.revokeObjectURL(url);
      }
    });
  }

  function transfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organization || !newOwnerId) return;
    void run(async () => {
      await transferOrganizationOwnership(
        client,
        organization.id,
        newOwnerId,
        transferReason,
      );
      setNewOwnerId("");
      setTransferReason("");
      setMessage("Владение передано участнику. Закрыть аккаунт можно повторно.");
      refresh();
    });
  }

  function archive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organization || !archiveConfirmed) return;
    void run(async () => {
      await archiveOrganization(client, organization.id, archiveReason);
      setArchiveConfirmed(false);
      setArchiveReason("");
      setMessage("Организация архивирована: данные сохранены, публикация остановлена.");
      refresh();
    });
  }

  function close(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closureConfirmation !== CLOSURE_CONFIRMATION) return;
    void run(async () => {
      const result = await closeMyAccount(client, closureReason);
      setClosure(result);
      setClosureReason("");
      setClosureConfirmation("");
      setMessage(
        result.mode === "deleted"
          ? "Аккаунт закрыт, неиспользуемая учётная запись удалена."
          : "Аккаунт закрыт: вход отключён, история сохраняет обезличенный идентификатор.",
      );
      refresh();
    });
  }

  const closed = closure !== null || status?.closed === true;

  return (
    <section
      id="workspace-privacy"
      className="card account-section"
      aria-labelledby="privacy-title"
    >
      <h2 id="privacy-title" className="card-title">
        Данные и конфиденциальность
      </h2>
      <p>
        Рабочее пространство хранит email учётной записи, название и тип организации,
        роли, адреса точек, сохранённые списки, черновые корзины, снимки отправленных
        запросов и события аудита. Hosted-базы нет: записи хранятся только в вашем рабочем
        пространстве. Ниже — уведомление о данных, экспорт собственных записей и закрытие
        аккаунта.
      </p>
      <p className="small muted">
        Версия уведомления: {PRIVACY_NOTICE_VERSION}. Вы вошли как {email}. Экспорт отдаёт
        только собственные строки; чужие организации, участники и приглашения в него не
        попадают. Удаление истории не выполняется: неизменяемые события сохраняются, а при
        закрытии аккаунта учётная запись обезличивается.
      </p>

      {statusError ? (
        <div className="notice notice-danger" role="alert">
          {statusError}{" "}
          <button
            className="btn"
            type="button"
            onClick={() => setStatusVersion((v) => v + 1)}
          >
            Повторить
          </button>
        </div>
      ) : null}
      {error ? (
        <div className="notice notice-danger" role="alert">
          {error}
        </div>
      ) : null}
      {message ? <div className="notice notice-info">{message}</div> : null}

      {closed ? (
        <div className="notice notice-warn">
          <p>
            Аккаунт закрыт. Действия с данными недоступны.{" "}
            {closure?.mode === "pseudonymized"
              ? "История сохраняет обезличенный идентификатор, вход отключён."
              : closure?.mode === "deleted"
                ? "Учётная запись удалена, состояние закрытия сохранено по стабильному id."
                : null}
          </p>
          <button
            className="btn"
            type="button"
            onClick={() => void client.auth.signOut()}
          >
            Завершить сеанс
          </button>
        </div>
      ) : (
        <>
          <form className="account-form" onSubmit={saveDecision}>
            <h3 className="subsection-title">Уведомление о данных</h3>
            <p className="small muted">
              {status?.noticeAcknowledged
                ? `Уведомление подтверждено${
                    status.decidedAt
                      ? ` ${new Date(status.decidedAt).toLocaleString()}`
                      : ""
                  }.`
                : "Уведомление ещё не подтверждено."}{" "}
              Необязательное согласие на контакт:{" "}
              {status?.optionalContactConsent ? "включено" : "выключено"}.
            </p>
            <label className="field field-checkbox" htmlFor="privacy-notice-ack">
              <input
                id="privacy-notice-ack"
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
              />
              Я прочитал(а) уведомление о данных
            </label>
            <label className="field field-checkbox" htmlFor="privacy-contact-consent">
              <input
                id="privacy-contact-consent"
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
              />
              Согласен(на) на необязательный контакт по закупкам (можно отозвать)
            </label>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={busy || !acknowledged}
            >
              Сохранить решение
            </button>
          </form>

          <div className="account-form">
            <h3 className="subsection-title">Экспорт собственных данных</h3>
            <p className="small muted">
              JSON содержит профиль входа, членства, точки, списки, черновые корзины,
              отправленные запросы и события конфиденциальности. Файл формируется локально
              и никуда не отправляется.
            </p>
            <button className="btn" type="button" onClick={exportData} disabled={busy}>
              Экспортировать мои данные (JSON)
            </button>
            {exportedJson ? (
              <pre className="privacy-export" aria-label="Экспорт моих данных">
                {exportedJson}
              </pre>
            ) : null}
          </div>

          {organization && isOwner ? (
            <div className="account-form">
              <h3 className="subsection-title">Владение организацией</h3>
              <p className="small muted">
                Закрыть аккаунт владельца можно только после передачи владения, если в
                организации есть другие участники.
              </p>
              {members.length > 0 ? (
                <form className="account-form" onSubmit={transfer}>
                  <label className="field" htmlFor="privacy-new-owner">
                    Новый владелец
                    <select
                      id="privacy-new-owner"
                      value={newOwnerId}
                      onChange={(event) => setNewOwnerId(event.target.value)}
                    >
                      <option value="">Выберите участника</option>
                      {members.map((member) => (
                        <option key={member.userId} value={member.userId}>
                          {member.email} · {member.role}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field" htmlFor="privacy-transfer-reason">
                    Причина передачи
                    <input
                      id="privacy-transfer-reason"
                      value={transferReason}
                      onChange={(event) => setTransferReason(event.target.value)}
                      minLength={3}
                      maxLength={1000}
                      required
                    />
                  </label>
                  <button className="btn" type="submit" disabled={busy || !newOwnerId}>
                    Передать владение
                  </button>
                </form>
              ) : (
                <p className="small muted">
                  Других участников нет: передача недоступна, при закрытии организация
                  будет архивирована.
                </p>
              )}
            </div>
          ) : null}

          {organization && isOwner && !archived ? (
            <form className="account-form" onSubmit={archive}>
              <h3 className="subsection-title">Архивация организации</h3>
              <p className="small muted">
                Архивация не удаляет историю: организация, точки и запросы остаются
                читаемыми участникам, предложения снимаются с публикации.
              </p>
              <label className="field" htmlFor="privacy-archive-reason">
                Причина архивации
                <input
                  id="privacy-archive-reason"
                  value={archiveReason}
                  onChange={(event) => setArchiveReason(event.target.value)}
                  minLength={3}
                  maxLength={1000}
                  required
                />
              </label>
              <label className="field field-checkbox" htmlFor="privacy-archive-confirm">
                <input
                  id="privacy-archive-confirm"
                  type="checkbox"
                  checked={archiveConfirmed}
                  onChange={(event) => setArchiveConfirmed(event.target.checked)}
                />
                Понимаю, что публикация организации и предложений остановится
              </label>
              <button className="btn" type="submit" disabled={busy || !archiveConfirmed}>
                Архивировать организацию
              </button>
            </form>
          ) : null}

          {archived ? (
            <div className="notice notice-warn">
              Организация находится в архиве: повторная архивация недоступна, а владение
              можно передать другому участнику.
            </div>
          ) : null}

          <form className="account-form" onSubmit={close}>
            <h3 className="subsection-title">Закрытие аккаунта</h3>
            <p className="small muted">
              Закрытие отключает вход. Если на аккаунт ссылается неизменяемая история,
              учётная запись обезличивается и сохраняет стабильный идентификатор; иначе
              запись входа удаляется. Неотправленные черновики и сохранённые списки
              удаляются, отправленные запросы и аудит остаются.
            </p>
            <label className="field" htmlFor="privacy-closure-reason">
              Причина закрытия
              <textarea
                id="privacy-closure-reason"
                value={closureReason}
                onChange={(event) => setClosureReason(event.target.value)}
                minLength={3}
                maxLength={1000}
                rows={3}
                required
              />
            </label>
            <label className="field" htmlFor="privacy-closure-confirm">
              Введите {CLOSURE_CONFIRMATION} для подтверждения
              <input
                id="privacy-closure-confirm"
                value={closureConfirmation}
                onChange={(event) => setClosureConfirmation(event.target.value)}
                autoComplete="off"
              />
            </label>
            <button
              className="btn btn-danger"
              type="submit"
              disabled={
                busy ||
                closureConfirmation !== CLOSURE_CONFIRMATION ||
                closureReason.trim().length < 3
              }
            >
              Закрыть аккаунт
            </button>
          </form>
        </>
      )}
    </section>
  );
}
