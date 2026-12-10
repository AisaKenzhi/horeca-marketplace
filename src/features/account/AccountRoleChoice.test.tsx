// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultLocale, getMessages } from "@/app/i18n";
import {
  AccountNextStep,
  AccountRoleChoice,
  type AccountIntent,
} from "./AccountRoleChoice";

const m = getMessages(defaultLocale()).accountIntent;

function renderChoice(
  value: AccountIntent,
  onChange: (intent: AccountIntent) => void = () => undefined,
): void {
  render(<AccountRoleChoice value={value} onChange={onChange} />);
}

afterEach(() => {
  cleanup();
});

describe("account role choice", () => {
  it("offers an explicit buyer or supplier choice", () => {
    renderChoice(null);

    expect(screen.getByRole("radio", { name: m.buyer })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: m.supplier })).not.toBeChecked();
    expect(screen.getByRole("group", { name: m.legend })).toBeInTheDocument();
  });

  it("reports the selected intent without granting anything itself", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderChoice(null, onChange);

    await user.click(screen.getByRole("radio", { name: m.buyer }));
    expect(onChange).toHaveBeenLastCalledWith("buyer");

    await user.click(screen.getByRole("radio", { name: m.supplier }));
    expect(onChange).toHaveBeenLastCalledWith("supplier");
    expect(screen.getByText(m.uiOnlyNote)).toBeInTheDocument();
    expect(screen.getByText(m.note)).toBeInTheDocument();
  });

  it("keeps the chosen radio checked when controlled by the parent", () => {
    renderChoice("supplier");
    expect(screen.getByRole("radio", { name: m.supplier })).toBeChecked();
  });
});

describe("account next step", () => {
  it("explains a buyer-specific next step", () => {
    render(<AccountNextStep intent="buyer" />);
    expect(screen.getByText(m.buyerNextStep, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(m.nextStepTitle, { exact: false })).toBeInTheDocument();
  });

  it("explains a supplier-specific next step", () => {
    render(<AccountNextStep intent="supplier" />);
    expect(screen.getByText(m.supplierNextStep, { exact: false })).toBeInTheDocument();
  });

  it("falls back to a neutral step when no role was chosen", () => {
    render(<AccountNextStep intent={null} context="workspace" />);
    expect(
      screen.getByText(m.workspaceNeutralNextStep, { exact: false }),
    ).toBeInTheDocument();
  });
});
