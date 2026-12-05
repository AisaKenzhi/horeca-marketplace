// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { App } from "./App";
import { getMessages, MESSAGES } from "./i18n";
import {
  buyerLists,
  buyerLocations,
  memberships,
  notifications,
  organizations,
  offers,
  products,
  suppliers,
} from "@/data/seed";
import {
  FULFILLMENT_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  SUBORDER_STATUS_LABELS,
} from "@/domain/orderLifecycle";

/**
 * BRAND-CLEAN-01: public copy (ru + kk), the static HTML shell and the
 * synthetic catalogue must not call the product a demo, a prototype or a beta.
 * The tokens are matched as whole words so unrelated words are not flagged.
 */
const FORBIDDEN =
  /(^|[^a-zа-яё0-9])(demo|prototype|beta|демо|прототип|бета)([^a-zа-яё0-9]|$)/i;

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectStrings(item, out);
  }
  return out;
}

describe("brand-clean — no demo/prototype/beta wording", () => {
  it("has no forbidden tokens in the ru or kk message catalogue", () => {
    for (const locale of ["ru", "kk"] as const) {
      const strings = collectStrings(MESSAGES[locale]);
      const offenders = strings.filter((text) => FORBIDDEN.test(text));
      expect({ locale, offenders }).toEqual({ locale, offenders: [] });
    }
  });

  it("has no forbidden tokens in the synthetic catalogue display fields", () => {
    const values = [
      ...organizations.map((row) => row.name),
      ...buyerLocations.flatMap((row) => [row.name, row.addressDemo]),
      ...suppliers.flatMap((row) => [
        row.displayName,
        row.coverageDemo,
        ...row.deliveryDaysDemo,
        ...row.deliveryWindowsDemo,
      ]),
      ...products.flatMap((row) => [
        row.name,
        row.brandDemo ?? "",
        row.manufacturerDemo ?? "",
        row.countryOfOriginDemo ?? "",
      ]),
      ...offers.flatMap((row) => [
        row.title,
        row.foodInfo?.ingredientsDemo ?? "",
        ...(row.foodInfo?.allergensDemo ?? []),
        row.foodInfo?.storageDemo ?? "",
        row.foodInfo?.labelNotesDemo ?? "",
      ]),
      ...memberships.map((row) => row.displayName),
      ...buyerLists.map((row) => row.name),
      ...notifications.flatMap((row) => [row.titleDemo, row.bodyDemo]),
      ...Object.values(SUBORDER_STATUS_LABELS),
      ...Object.values(FULFILLMENT_STATUS_LABELS),
      ...Object.values(PAYMENT_STATUS_LABELS),
    ];
    const offenders = values.filter((text) => FORBIDDEN.test(text));
    expect(offenders).toEqual([]);
  });

  it("has no forbidden tokens in index.html", () => {
    const html = readFileSync(join(process.cwd(), "index.html"), "utf8");
    expect(html).not.toMatch(FORBIDDEN);
  });
});

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider>
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.lang = "";
});

describe("brand-clean — default build DOM", () => {
  for (const locale of ["ru", "kk"] as const) {
    it(`keeps public screens clean and hides the role switcher (${locale})`, async () => {
      window.localStorage.setItem("horeca.locale", locale);
      for (const path of ["/", "/catalog", "/about", "/for-suppliers"]) {
        renderAt(path);
        expect(await screen.findByRole("main")).toBeInTheDocument();
        expect(document.body.textContent ?? "").not.toMatch(FORBIDDEN);
        // The persona switcher and the operator card are opt-in review tools.
        expect(
          screen.queryByLabelText(getMessages(locale).shell.personaLabel),
        ).toBeNull();
        cleanup();
      }
    });
  }

  it("shows the localized unit price instead of a raw base-unit code", async () => {
    renderAt("/catalog");
    const row = (await screen.findByText(/Мука пшеничная в\/с/)).closest("article");
    expect(row).not.toBeNull();
    const term = within(row as HTMLElement)
      .getByText(getMessages("ru").common.unitPrice)
      .closest("div");
    const value = term?.querySelector("dd");
    expect(value?.textContent).toMatch(/\/\s*кг/);
    expect(value?.textContent).not.toMatch(/\/\s*kg/);
  });

  it("uses the Kazakh unit label for the unit price in kk", async () => {
    window.localStorage.setItem("horeca.locale", "kk");
    renderAt("/catalog");
    const row = (await screen.findByText(/Мука пшеничная в\/с/)).closest("article");
    expect(row).not.toBeNull();
    const term = within(row as HTMLElement)
      .getByText(getMessages("kk").common.unitPrice)
      .closest("div");
    const value = term?.querySelector("dd");
    expect(value?.textContent).toMatch(/\/\s*кг/);
    expect(value?.textContent).not.toMatch(/\/\s*kg/);
  });

  // Devin review (PR #119): without the opt-in review tools the unconfigured
  // admin gate must not offer the operator queue — a buyer-role visitor would
  // only reach an access denial with no switcher to recover.
  it("keeps the operator queue offer off the unconfigured admin gate", async () => {
    renderAt("/admin");
    expect(
      await screen.findByRole("heading", { name: "Панель платформы" }),
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: "Открыть очередь оператора" })).toBeNull();
    expect(screen.queryByText(/Синтетическую очередь можно открыть/)).toBeNull();
    expect(screen.getAllByRole("link", { name: "О проекте" }).length).toBeGreaterThan(0);
  });
});
