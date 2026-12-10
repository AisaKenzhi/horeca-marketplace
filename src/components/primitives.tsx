/**
 * Shared presentational components.
 *
 * Kept small and reusable; no business rules live here. All user-facing text
 * comes from the i18n messages passed in, never hard-coded in the markup.
 */

import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Link, type LinkProps } from "react-router-dom";
import type { Freshness } from "@/domain/freshness";
import { formatMoney, type Money } from "@/domain/money";

export function MoneyText({ value }: { value: Money | null }): ReactNode {
  if (value === null) return <span className="muted">—</span>;
  return <span className="money">{formatMoney(value)}</span>;
}

export function FreshnessBadge({
  freshness,
  observedAt,
  labelUpdated,
  labelStale,
  labelUnknown,
}: {
  freshness: Freshness;
  observedAt: string | null;
  labelUpdated: string;
  labelStale: string;
  labelUnknown: string;
}): ReactNode {
  if (freshness.state === "unknown") {
    return (
      <span className="badge badge-unknown" title={observedAt ?? undefined}>
        {labelUnknown}
      </span>
    );
  }
  const when = observedAt ? new Date(observedAt).toLocaleString("ru-KZ") : "";
  if (freshness.state === "stale") {
    return (
      <span className="badge badge-stale">
        {labelStale} · {labelUpdated} {when}
      </span>
    );
  }
  return (
    <span className="badge badge-fresh">
      {labelUpdated} {when}
    </span>
  );
}

export function StatusPill({
  label,
  tone,
}: {
  label: string;
  tone: "neutral" | "info" | "warn" | "ok" | "bad";
}): ReactNode {
  return <span className={`pill pill-${tone}`}>{label}</span>;
}

export function Section({
  heading,
  children,
  headingId,
}: {
  heading: string;
  children: ReactNode;
  headingId?: string;
}): ReactNode {
  return (
    <section className="card" aria-labelledby={headingId}>
      <h2 id={headingId} className="card-title">
        {heading}
      </h2>
      {children}
    </section>
  );
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "warn" | "danger" | "demo" | "success" | "neutral";
  children: ReactNode;
}): ReactNode {
  return (
    <div className={`notice notice-${tone}`} role="note">
      {children}
    </div>
  );
}

export function EmptyState({
  message,
  action,
}: {
  message: string;
  action?: ReactNode;
}): ReactNode {
  return (
    <div className="empty" role="status">
      <p>{message}</p>
      {action}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Design-foundation components (docs/design/product-ready-design.md §5).
 * Presentational only: they carry no permissions and no business rules.
 * ------------------------------------------------------------------------- */

export type ButtonVariant = "primary" | "outline" | "ghost" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly fullWidth?: boolean;
}

export function Button({
  variant = "outline",
  fullWidth = false,
  className,
  type = "button",
  ...props
}: ButtonProps): ReactNode {
  const classes = ["btn", `btn-${variant}`, fullWidth ? "btn-block" : "", className]
    .filter(Boolean)
    .join(" ");
  return <button type={type} className={classes} {...props} />;
}

export interface ButtonLinkProps extends LinkProps {
  readonly variant?: ButtonVariant;
  readonly fullWidth?: boolean;
}

export function ButtonLink({
  variant = "outline",
  fullWidth = false,
  className,
  ...props
}: ButtonLinkProps): ReactNode {
  const classes = ["btn", `btn-${variant}`, fullWidth ? "btn-block" : "", className]
    .filter(Boolean)
    .join(" ");
  return <Link className={classes} {...props} />;
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { readonly label: string }): ReactNode {
  return (
    <button
      type="button"
      className={["iconbtn", className].filter(Boolean).join(" ")}
      aria-label={label}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Visible label + control. `hideLabel` keeps the label for assistive tech
 * without showing it twice when the surrounding design already repeats it.
 */
export function Field({
  htmlFor,
  label,
  hint,
  error,
  hideLabel = false,
  className,
  children,
}: {
  htmlFor: string;
  label: string;
  hint?: string;
  error?: string;
  hideLabel?: boolean;
  className?: string;
  children: ReactNode;
}): ReactNode {
  const base = useId();
  const hintId = hint ? `${base}-hint` : undefined;
  const errorId = error ? `${base}-error` : undefined;
  const describedBy = [hintId, errorId]
    .filter((id): id is string => Boolean(id))
    .join(" ");
  const controlProps: { "aria-describedby"?: string; "aria-invalid"?: true } = {};
  const control = isValidElement<{ "aria-describedby"?: string; "aria-invalid"?: true }>(
    children,
  )
    ? (() => {
        const merged = [children.props["aria-describedby"], describedBy]
          .filter((id): id is string => Boolean(id))
          .join(" ");
        if (merged.length > 0) controlProps["aria-describedby"] = merged;
        if (error) controlProps["aria-invalid"] = true;
        return cloneElement(children, controlProps);
      })()
    : children;
  return (
    <div className={["field", className].filter(Boolean).join(" ")}>
      <label htmlFor={htmlFor} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </label>
      {control}
      {hint ? (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="field-error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export type StatusTone = "success" | "warning" | "error" | "info" | "demo" | "neutral";

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: StatusTone;
}): ReactNode {
  return <span className={`status-badge status-badge-${tone}`}>{label}</span>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}): ReactNode {
  return (
    <header className="pagehead">
      <div className="pagehead-text">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {description ? <p className="pagehead-lead">{description}</p> : null}
      </div>
      {actions ? <div className="pagehead-actions">{actions}</div> : null}
    </header>
  );
}

/** Scrollable data table with a named region for keyboard users. */
export function DataTable({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}): ReactNode {
  return (
    <div
      className={["table-wrap", className].filter(Boolean).join(" ")}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <table className="table">{children}</table>
    </div>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal/sheet: initial focus, Tab trap, Escape and focus restore.
 * Kept small on purpose; screens own their copy and actions.
 */
export function Modal({
  open,
  onClose,
  title,
  closeLabel,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Localized accessible label for the close action; screens own the copy. */
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
}): ReactNode {
  const panel = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = panel.current;
    const first = node?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? node)?.focus();

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (item) => item.offsetParent !== null || item === document.activeElement,
      );
      if (items.length === 0) {
        event.preventDefault();
        node.focus();
        return;
      }
      const firstItem = items[0]!;
      const lastItem = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="modal-backdrop">
      <div
        ref={panel}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="modal-header">
          <h2 id={titleId} className="card-title">
            {title}
          </h2>
          <Button variant="ghost" onClick={onClose}>
            {closeLabel}
          </Button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function LoadingState({ message }: { message: string }): ReactNode {
  return (
    <p className="loading" role="status" aria-live="polite">
      {message}
    </p>
  );
}

export function ErrorState({ message }: { message: string }): ReactNode {
  return (
    <p className="error" role="alert">
      {message}
    </p>
  );
}
