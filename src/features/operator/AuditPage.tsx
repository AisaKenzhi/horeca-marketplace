/**
 * DESIGN-ADMIN-01 audit journal (demo path).
 *
 * Append-only history of the local session. Correcting a mistake is a new
 * compensating event, never an edit. The screen never exports PII or secrets and
 * labels the timezone as the local demo zone rather than implying UTC.
 */
import { useMemo, useState, type ReactNode } from "react";
import { useApp } from "@/app/store";
import {
  DataTable,
  EmptyState,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { canModerateContent } from "@/domain/authorization";

function dayKey(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function dayLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("ru-KZ", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function AuditPage(): ReactNode {
  const { state, membership, messages } = useApp();
  const [query, setQuery] = useState("");
  const [day, setDay] = useState("");

  const events = useMemo(
    () =>
      [...state.audit]
        .filter((event) => {
          const key = dayKey(event.at);
          return day.length === 0 || key === day;
        })
        .filter((event) => {
          const normalized = query.trim().toLocaleLowerCase("ru");
          if (normalized.length === 0) return true;
          return [event.action, event.entityType, event.entityId, event.actorRole ?? ""]
            .join(" ")
            .toLocaleLowerCase("ru")
            .includes(normalized);
        })
        .sort((a, b) => b.at.localeCompare(a.at)),
    [state.audit, query, day],
  );

  const periods = useMemo(() => {
    const map = new Map<string, string>();
    for (const event of state.audit) {
      const key = dayKey(event.at);
      if (key) map.set(key, dayLabel(event.at));
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [state.audit]);

  if (!canModerateContent(membership)) {
    return (
      <div className="stack">
        <PageHeader eyebrow="Оператор · локальный контур" title={messages.nav.audit} />
        <Notice tone="warn">Доступ к журналу ограничен (демо).</Notice>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Оператор · локальный контур"
        title="Журнал действий"
        description="Неизменяемая история локальной демо-сессии. Исправления — новыми компенсирующими событиями."
      />

      <Notice tone="info">
        Журнал только добавляется. Он не содержит секретов, токенов, персональных
        контактов, SQL и чужих данных; время указано в локальной демо-зоне.
      </Notice>

      <div className="filters">
        <div className="search">
          <input
            aria-label="Поиск в журнале"
            placeholder="Сущность или тип события"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <select
          aria-label="Период журнала"
          value={day}
          onChange={(event) => setDay(event.target.value)}
        >
          <option value="">Все даты</option>
          {periods.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {events.length === 0 ? (
        <EmptyState
          message={
            state.audit.length === 0
              ? "Событий пока нет. Совершите действие под другой демо-ролью."
              : "По этому фильтру событий нет."
          }
        />
      ) : (
        <DataTable label="Журнал событий">
          <caption className="sr-only">Журнал событий локальной демо-сессии</caption>
          <thead>
            <tr>
              <th scope="col">Время · локальная зона</th>
              <th scope="col">Событие</th>
              <th scope="col">Субъект</th>
              <th scope="col">Сущность / версия</th>
              <th scope="col">Итог</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td data-label="Время">{new Date(event.at).toLocaleString("ru-KZ")}</td>
                <td data-label="Событие">{event.action}</td>
                <td data-label="Субъект">{event.actorRole ?? "—"}</td>
                <td data-label="Сущность / версия">
                  {event.entityType}:{event.entityId}
                </td>
                <td data-label="Итог">
                  <StatusBadge label="Записано" tone="success" />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <p className="footer-note">
        Журнал не показывает секреты, токены, персональные контакты, SQL и чужие данные.
      </p>
    </div>
  );
}
