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

/**
 * BRAND-CLEAN-02: residual concept / synthetic-data / fictional / future-product
 * / local-environment disclaimers must not reach the rendered UI in either
 * locale. Matched as substrings because Kazakh letters are outside the ASCII
 * word-boundary class used by FORBIDDEN.
 */
const DISCLAIMER =
  /концепт|синтетическ|вымышленн|будущего продукта|локальная среда|не реальные организации|тұжырымдама|синтетикалық|ойдан шығарылған|болашақ өнім|жергілікті орта/i;

/**
 * BRAND-ASPAZO-01: the technical "local contour" jargon and the old
 * "example data" markers are gone from the rendered UI. A substring match is
 * used because the Kazakh forms fall outside the ASCII word-boundary class.
 */
const RESIDUAL_JARGON =
  /контур|рабочая среда|жұмыс ортасы|Только примеры|Тек мысалдар|·\s*примеры|·\s*мысалдар|адрес примера|мысал мекенжай|примеры ассортимента|ассортимент мысалдары/i;

/** The old brand must not survive; `HoReCa` as an industry segment may. */
const OLD_BRAND = /horeca\.|HoReCa Marketplace/i;

function activeConfigLines(text: string): string {
  return text
    .split("\n")
    .filter((line) => !line.trim().startsWith("#"))
    .join("\n");
}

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

  it("has no residual concept/synthetic disclaimers in the ru or kk catalogue", () => {
    for (const locale of ["ru", "kk"] as const) {
      const strings = collectStrings(MESSAGES[locale]);
      const offenders = strings.filter((text) => DISCLAIMER.test(text));
      expect({ locale, offenders }).toEqual({ locale, offenders: [] });
    }
  });

  it("has no contour/example jargon or old brand in the ru or kk catalogue", () => {
    for (const locale of ["ru", "kk"] as const) {
      const strings = collectStrings(MESSAGES[locale]);
      expect({
        locale,
        offenders: strings.filter((t) => RESIDUAL_JARGON.test(t)),
      }).toEqual({
        locale,
        offenders: [],
      });
      expect({ locale, offenders: strings.filter((t) => OLD_BRAND.test(t)) }).toEqual({
        locale,
        offenders: [],
      });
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
    expect(values.filter((text) => DISCLAIMER.test(text))).toEqual([]);
  });

  it("has no forbidden tokens in index.html", () => {
    const html = readFileSync(join(process.cwd(), "index.html"), "utf8");
    expect(html).not.toMatch(FORBIDDEN);
    expect(html).not.toMatch(OLD_BRAND);
    expect(html).toContain("Aspazo");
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
        expect(document.body.textContent ?? "").not.toMatch(DISCLAIMER);
        expect(document.body.textContent ?? "").not.toMatch(RESIDUAL_JARGON);
        expect(document.body.textContent ?? "").not.toMatch(OLD_BRAND);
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
    expect(screen.queryByText(/Очередь оператора можно открыть/)).toBeNull();
    expect(screen.getAllByRole("link", { name: "О проекте" }).length).toBeGreaterThan(0);
  });
});

describe("brand-clean — public deploy configs stay indexable", () => {
  it("does not force VITE_NOINDEX or add a global noindex header", () => {
    for (const file of [
      "deploy/netlify.toml",
      "deploy/vercel.json",
      "deploy/_headers",
    ] as const) {
      const active = activeConfigLines(readFileSync(join(process.cwd(), file), "utf8"));
      expect(active, `${file} forces VITE_NOINDEX=true`).not.toMatch(
        /VITE_NOINDEX\s*[:=]\s*["']?true/i,
      );
      expect(active, `${file} sends a global X-Robots-Tag`).not.toMatch(/X-Robots-Tag/i);
    }

    for (const file of [
      "deploy/serve-local-demo.sh",
      "deploy/serve-domain-demo.sh",
      ".github/workflows/deploy-demo.yml",
    ] as const) {
      const active = activeConfigLines(readFileSync(join(process.cwd(), file), "utf8"));
      expect(active, `${file} forces VITE_NOINDEX=true`).not.toMatch(
        /VITE_NOINDEX\s*[:=]\s*["']?true/i,
      );
      expect(active, `${file} adds a global noindex header`).not.toMatch(
        /add_header\s+X-Robots-Tag/i,
      );
    }
  });

  it("builds the public origin from the deployed host, not localhost", () => {
    for (const file of [
      "deploy/serve-local-demo.sh",
      "deploy/serve-domain-demo.sh",
    ] as const) {
      const text = readFileSync(join(process.cwd(), file), "utf8");
      expect(text, `${file} passes VITE_SITE_URL to the build`).toMatch(
        /VITE_SITE_URL="\$SITE_URL" npm run build/,
      );
    }
    expect(
      readFileSync(join(process.cwd(), ".github/workflows/deploy-demo.yml"), "utf8"),
    ).toMatch(/VITE_SITE_URL:/);
  });

  it("keeps the optional kill switch, the legacy-vhost migration and the SPA fallback", () => {
    expect(readFileSync(join(process.cwd(), "vite.config.ts"), "utf8")).toMatch(
      /VITE_NOINDEX/,
    );
    expect(readFileSync(join(process.cwd(), "deploy/_redirects"), "utf8")).toMatch(
      /\/app\.html/,
    );
    const domainScript = readFileSync(
      join(process.cwd(), "deploy/serve-domain-demo.sh"),
      "utf8",
    );
    // BRAND-CLEAN-02: a redeploy over an existing legacy vhost must migrate
    // BOTH the global noindex header and the index.html SPA fallback, so
    // private routes keep serving the noindex app.html shell.
    expect(domainScript).toMatch(/legacy noindex header/i);
    expect(domainScript).toMatch(/try_files\[\^;\]\* \/index\\\.html/);
    expect(domainScript).toMatch(/#\\1\/app\.html;#g/);
    // The external check must verify the raw robots directives on a public
    // page AND a private route, not just the HTTP status. The homepage
    // expectation comes from the built artifact, so a deliberate
    // VITE_NOINDEX build is validated against its own request.
    expect(domainScript).toMatch(/EXPECTED_HOME_ROBOTS/);
    expect(domainScript).toMatch(/dist\/index\.html/);
    expect(domainScript).toMatch(/content="noindex, nofollow"/);
  });
});
