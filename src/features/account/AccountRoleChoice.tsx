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
import { Icon } from "@/components/icons";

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
      <div className="rolecard-stack">
        <label className={`rolecard ${value === "buyer" ? "rolecard-selected" : ""}`}>
          <input
            type="radio"
            name="account-intent"
            value="buyer"
            aria-labelledby="account-intent-buyer-title"
            checked={value === "buyer"}
            onChange={() => onChange("buyer")}
          />
          <Icon name="basket" size={24} />
          <span className="rolecard-text">
            <strong id="account-intent-buyer-title">{m.buyer}</strong>
            <p>{m.buyerHint}</p>
          </span>
        </label>
        <label className={`rolecard ${value === "supplier" ? "rolecard-selected" : ""}`}>
          <input
            type="radio"
            name="account-intent"
            value="supplier"
            aria-labelledby="account-intent-supplier-title"
            checked={value === "supplier"}
            onChange={() => onChange("supplier")}
          />
          <Icon name="box" size={24} />
          <span className="rolecard-text">
            <strong id="account-intent-supplier-title">{m.supplier}</strong>
            <p>{m.supplierHint}</p>
          </span>
        </label>
      </div>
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
