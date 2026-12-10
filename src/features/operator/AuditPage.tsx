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
  const copy = messages.adminScreens.audit;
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
        <PageHeader eyebrow={copy.eyebrow} title={messages.nav.audit} />
        <Notice tone="warn">{copy.accessRestricted}</Notice>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      <Notice tone="info">{copy.notice}</Notice>

      <div className="filters">
        <div className="search">
          <input
            aria-label={copy.searchAria}
            placeholder={copy.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <select
          aria-label={copy.periodAria}
          value={day}
          onChange={(event) => setDay(event.target.value)}
        >
          <option value="">{copy.allDates}</option>
          {periods.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {events.length === 0 ? (
        <EmptyState
          message={state.audit.length === 0 ? copy.emptyNoEvents : copy.emptyFiltered}
        />
      ) : (
        <DataTable label={copy.tableLabel}>
          <caption className="sr-only">{copy.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{copy.timeHeader}</th>
              <th scope="col">{copy.event}</th>
              <th scope="col">{copy.actor}</th>
              <th scope="col">{copy.entity}</th>
              <th scope="col">{copy.result}</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td data-label={copy.dataTime}>
                  {new Date(event.at).toLocaleString("ru-KZ")}
                </td>
                <td data-label={copy.event}>{event.action}</td>
                <td data-label={copy.actor}>{event.actorRole ?? "—"}</td>
                <td data-label={copy.entity}>
                  {event.entityType}:{event.entityId}
                </td>
                <td data-label={copy.result}>
                  <StatusBadge label={copy.recorded} tone="success" />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <p className="footer-note">{copy.footer}</p>
    </div>
  );
}
