/**
 * UI-only buyer/supplier intent for the account form.
 *
 * This value is never passed to Supabase Auth, an RPC or a migration. The
 * server derives organization type and membership role from the database when
 * the workspace is created; selecting a radio button here grants no rights.
 */
import type { ReactNode } from "react";
import { defaultLocale, getMessages } from "@/app/i18n";
import { Notice } from "@/components/primitives";

export type AccountIntent = "buyer" | "supplier" | null;

export function AccountRoleChoice({
  value,
  onChange,
}: {
  readonly value: AccountIntent;
  readonly onChange: (intent: AccountIntent) => void;
}): ReactNode {
  const m = getMessages(defaultLocale()).accountIntent;
  return (
    <fieldset className="account-role-choice">
      <legend>{m.legend}</legend>
      <label className="field-checkbox">
        <input
          type="radio"
          name="account-intent"
          value="buyer"
          checked={value === "buyer"}
          onChange={() => onChange("buyer")}
        />
        {m.buyer}
      </label>
      <label className="field-checkbox">
        <input
          type="radio"
          name="account-intent"
          value="supplier"
          checked={value === "supplier"}
          onChange={() => onChange("supplier")}
        />
        {m.supplier}
      </label>
      <p className="small muted">{m.note}</p>
      <p className="small muted">{m.uiOnlyNote}</p>
    </fieldset>
  );
}

export function AccountNextStep({
  intent,
  context = "form",
}: {
  readonly intent: AccountIntent;
  readonly context?: "form" | "workspace";
}): ReactNode {
  const m = getMessages(defaultLocale()).accountIntent;
  const text =
    context === "workspace"
      ? intent === "buyer"
        ? m.workspaceBuyerNextStep
        : intent === "supplier"
          ? m.workspaceSupplierNextStep
          : m.workspaceNeutralNextStep
      : intent === "buyer"
        ? m.buyerNextStep
        : intent === "supplier"
          ? m.supplierNextStep
          : m.neutralNextStep;
  return (
    <Notice tone="info">
      <strong>{m.nextStepTitle}</strong> {text}
    </Notice>
  );
}
