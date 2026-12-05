/**
 * DESIGN-ADMIN-01 shared honest states.
 *
 * A function that is not connected in the local contour gets a disabled control
 * WITH a visible, specific reason instead of a dead primary action or a fake
 * success. These components carry no permissions.
 */
import { useId, type ReactNode } from "react";
import { useApp } from "@/app/store";
import { Button } from "@/components/primitives";

export function DisabledAction({
  label,
  reason,
}: {
  readonly label: string;
  readonly reason: string;
}): ReactNode {
  const reasonId = useId();
  return (
    <span className="admin-disabled-action">
      <Button variant="ghost" disabled aria-describedby={reasonId}>
        {label}
      </Button>
      <span className="small muted" id={reasonId}>
        {reason}
      </span>
    </span>
  );
}

export function AdminDataError({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}): ReactNode {
  const { messages } = useApp();
  const m = messages.adminScreens.shared;
  return (
    <section className="card" aria-labelledby="admin-data-error-title">
      <h2 className="card-title" id="admin-data-error-title">
        {m.dataUnavailable}
      </h2>
      <p className="error" role="alert">
        {message}
      </p>
      <Button onClick={onRetry}>{m.retryLoad}</Button>
    </section>
  );
}
