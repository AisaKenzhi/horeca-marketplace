import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { navTo } from "./helpers/nav";

/**
 * QA slice for the local redesign (see docs/team-lead-plan.md §4 and the
 * redesign plan evidence pack): public landing, registration role hint,
 * role-aware buyer/supplier/admin menus, trusted-only admin panel, mobile
 * reflow/keyboard/focus/alert, axe gate and persistent demo marking.
 *
 * All data is synthetic and all auth/REST calls are mocked against the local
 * preview origin. Nothing is registered, ordered, paid or sent externally.
 *
 * The redesign code is not in the integration base (c2bb1be) yet. Every test
 * is gated on the public landing CTA in beforeEach and is honestly SKIPPED
 * until the coder slice is merged; once the CTA exists, the same assertions
 * run in both desktop and mobile projects.
 */

const LOCAL_SUPABASE_URL = "http://127.0.0.1:4173";
const MOCK_PUBLISHABLE_KEY = "sb_publishable_playwright-test-key";
const usesLocalAuthMock =
  process.env.VITE_SUPABASE_URL === LOCAL_SUPABASE_URL &&
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY === MOCK_PUBLISHABLE_KEY;
const SKIP_REASON =
  "Redesign slice is not integrated into this build: public landing CTA is absent.";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const ACCOUNT_USER_ID = "00000000-0000-4000-8000-000000000401";
const ACCOUNT_ORG_ID = "00000000-0000-4000-8000-000000000402";
const PENDING_SUPPLIER_ORG_ID = "00000000-0000-4000-8000-000000000403";
const ACCOUNT_EMAIL = "e2e.redesign@example.test";
const SIGNUP_EMAIL = "e2e.redesign.supplier@example.test";
const observedAt = new Date().toISOString();

interface MockResponse {
  readonly status: number;
  readonly body: unknown;
}

interface RoleOption {
  readonly label: string;
  readonly locator: Locator;
  readonly kind: "radio" | "button";
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function fulfillJson(route: Route, body: unknown): Promise<void> {
  const count = Array.isArray(body) ? body.length : 1;
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: {
      "content-range": `0-${Math.max(0, count - 1)}/${count}`,
      "x-supabase-api-version": "2024-01-01",
    },
    body: JSON.stringify(body),
  });
}

/** Find a CTA regardless of whether the redesign renders a link or a button. */
async function findCta(page: Page, name: RegExp): Promise<Locator> {
  const link = page.getByRole("link", { name });
  if ((await link.count()) > 0) return link.first();
  return page.getByRole("button", { name }).first();
}

async function primaryNav(page: Page): Promise<Locator> {
  // Both shells own nav#primary-nav, and after a client-side route change the
  // outgoing guest header can stay mounted for a frame. Every menu test targets
  // the workspace, so wait for its shell instead of trusting whichever header
  // happens to be visible right now.
  const workspace = page.locator(".workspace-header");
  await expect(workspace).toBeVisible();
  // The workspace nav lives in the sidebar, which is a sibling of the header.
  const nav = page.locator("aside.sidebar nav#primary-nav");
  const toggle = workspace.getByRole("button", { name: "Меню" });

  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (await nav.isVisible()) return nav;
    // A navigation link inside the drawer also closes it. Wait until that close
    // is committed, otherwise the toggle click below can be swallowed by the
    // same React batch and the drawer stays shut.
    await expect(toggle)
      .toHaveAttribute("aria-expanded", "false", { timeout: 3_000 })
      .catch(() => undefined);
    if (await nav.isVisible()) return nav;
    await toggle.click();
    await page.waitForTimeout(100);
  }
  await expect(nav).toBeVisible();
  return nav;
}

async function switchPersona(page: Page, match: RegExp): Promise<void> {
  const select = page.getByLabel("Выбор демонстрационной роли");
  const options = select.locator("option");
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    const text = await options.nth(i).textContent();
    if (text && match.test(text)) {
      const value = await options.nth(i).getAttribute("value");
      if (value) {
        await select.selectOption(value);
        return;
      }
    }
  }
  throw new Error(`Demo persona not found for ${match}`);
}

/** Client-side navigation that keeps the in-memory demo state intact. */
async function clientNavigate(page: Page, path: string): Promise<void> {
  await page.evaluate((nextPath) => {
    const current = (window.history.state ?? {}) as { idx?: number };
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", nextPath);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

async function expectNoHorizontalOverflow(page: Page, screen: string): Promise<void> {
  const { documentWidth, viewportWidth } = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(
    documentWidth,
    `horizontal overflow on ${screen}: document ${documentWidth}px, viewport ${viewportWidth}px`,
  ).toBeLessThanOrEqual(viewportWidth);
}

/**
 * axe reads computed colours at one instant. While a 120 ms colour transition
 * runs it can catch an intermediate blend (e.g. right after a tab click) that
 * never exists as a settled state, which made the contrast rule flaky on CI.
 * Wait for running CSS animations/transitions and two frames before scanning.
 */
async function expectNoA11yViolations(page: Page, screen: string): Promise<void> {
  await page.evaluate(async () => {
    // Only finite transitions can settle; a looping loading pulse never
    // finishes, so waiting on it would hang the scan instead of stabilising it.
    const finite = document.getAnimations().filter((animation) => {
      const endTime = animation.effect?.getComputedTiming().endTime ?? 0;
      return Number.isFinite(endTime);
    });
    await Promise.all(
      finite.map((animation) => animation.finished.catch(() => undefined)),
    );
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(null))),
    );
  });
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = violations
    .map(
      (v) =>
        `[${v.impact}] ${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    )
    .join("\n");
  expect(violations, `a11y violations on ${screen}:\n${summary}`).toEqual([]);
}

/** Roles may be implemented as native radios or as aria-pressed buttons. */
async function roleOption(page: Page, label: string): Promise<RoleOption> {
  const radio = page.getByRole("radio", { name: label });
  if ((await radio.count()) > 0) return { label, locator: radio.first(), kind: "radio" };
  const button = page.getByRole("button", { name: label, exact: true });
  if ((await button.count()) > 0)
    return { label, locator: button.first(), kind: "button" };
  throw new Error(`Registration role option "${label}" is missing`);
}

async function isSelected(option: RoleOption): Promise<boolean> {
  if (option.kind === "radio") return option.locator.isChecked();
  return (await option.locator.getAttribute("aria-pressed")) === "true";
}

async function expectSelected(option: RoleOption): Promise<void> {
  if (option.kind === "radio") await expect(option.locator).toBeChecked();
  else await expect(option.locator).toHaveAttribute("aria-pressed", "true");
}

async function expectUnselected(option: RoleOption): Promise<void> {
  if (option.kind === "radio") await expect(option.locator).not.toBeChecked();
  else await expect(option.locator).toHaveAttribute("aria-pressed", "false");
}

async function mockAuthEndpoint(
  page: Page,
  respond: (
    pathname: string,
    requestBody: Record<string, unknown>,
    method: string,
  ) => MockResponse,
): Promise<void> {
  await page.route(`${LOCAL_SUPABASE_URL}/auth/v1/**`, async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const parsed: unknown = request.postDataJSON();
    const requestBody = isJsonObject(parsed) ? parsed : {};
    const response = respond(pathname, requestBody, request.method());
    await route.fulfill({
      status: response.status,
      contentType: "application/json",
      headers: { "x-supabase-api-version": "2024-01-01" },
      body: JSON.stringify(response.body),
    });
  });
}

function signedInUser(): Record<string, unknown> {
  return {
    id: ACCOUNT_USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: ACCOUNT_EMAIL,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    email_confirmed_at: observedAt,
  };
}

interface AccountMockState {
  moderatorChecks: number;
}

/** Only local mock rows; a foreign org id is never returned by these handlers. */
async function installAccountMocks(
  page: Page,
  moderator: boolean,
): Promise<AccountMockState> {
  const state: AccountMockState = { moderatorChecks: 0 };
  await mockAuthEndpoint(page, (pathname) => {
    if (pathname.endsWith("/token")) {
      return {
        status: 200,
        body: {
          access_token: "mock-access-token",
          token_type: "bearer",
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          refresh_token: "mock-refresh-token",
          user: signedInUser(),
        },
      };
    }
    if (pathname.endsWith("/user")) return { status: 200, body: signedInUser() };
    return { status: 401, body: { message: "Missing authorization header" } };
  });

  await page.route(`${LOCAL_SUPABASE_URL}/rest/v1/**`, async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname.includes("/rpc/")) {
      if (pathname.endsWith("/is_platform_moderator")) {
        state.moderatorChecks += 1;
        await fulfillJson(route, moderator);
        return;
      }
      if (pathname.endsWith("/list_pending_supplier_profiles")) {
        await fulfillJson(
          route,
          moderator
            ? [
                {
                  organization_id: PENDING_SUPPLIER_ORG_ID,
                  display_name: "Synthetic pending supplier",
                  verification_status: "pending",
                  created_at: observedAt,
                },
              ]
            : [],
        );
        return;
      }
      await fulfillJson(route, []);
      return;
    }
    if (request.method() === "GET") {
      const table = pathname.split("/").at(-1) ?? "";
      const rowsByTable: Record<string, readonly unknown[]> = {
        organizations: [
          {
            id: ACCOUNT_ORG_ID,
            name: "E2E redesign buyer",
            organization_type: "buyer",
            created_by: ACCOUNT_USER_ID,
            created_at: observedAt,
          },
        ],
        organization_memberships: [{ organization_id: ACCOUNT_ORG_ID, role: "buyer" }],
        buyer_locations: [],
        supplier_profiles: [],
        catalog_offers: [],
        buyer_procurement_lists: [],
        buyer_procurement_list_items: [],
        buyer_draft_carts: [],
        buyer_draft_cart_items: [],
        buyer_procurement_requests: [],
        buyer_procurement_request_lines: [],
      };
      await fulfillJson(route, rowsByTable[table] ?? []);
      return;
    }
    await fulfillJson(route, []);
  });
  return state;
}

async function signInAccount(page: Page): Promise<void> {
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Вход в HoReCa Marketplace" }),
  ).toBeVisible();
  await page.getByLabel("Email").fill(ACCOUNT_EMAIL);
  await page.getByLabel("Пароль").fill("synthetic-e2e-password");
  await page.getByRole("button", { name: "Войти" }).last().click();
  await expect(page.getByRole("heading", { name: "Рабочее пространство" })).toBeVisible();
}

/** Account navigation may be a tab, link or button after the redesign. */
async function openAccountAdminSection(page: Page): Promise<void> {
  const queueHeading = page.getByRole("heading", {
    name: "Очередь проверки поставщиков",
  });
  if ((await queueHeading.count()) > 0) return;
  for (const name of [/админ/i, /модерац/i, /очередь проверки/i]) {
    for (const role of ["tab", "link", "button"] as const) {
      const control = page.getByRole(role, { name });
      if ((await control.count()) > 0) {
        await control.first().click();
        return;
      }
    }
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  const landingCta = await findCta(page, /Перейти в каталог/i);
  test.skip((await landingCta.count()) === 0, SKIP_REASON);
});

test("public landing is reachable anonymously and both CTAs stay honest", async ({
  page,
}) => {
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByText("Beta", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Вход", exact: true })).toBeVisible();
  expect(await page.locator(".notice-demo").count()).toBe(0);

  for (const falsePromise of [/оплачено/i, /заказ принят/i, /доставка включена/i]) {
    await expect(page.getByText(falsePromise)).toHaveCount(0);
  }

  await (await findCta(page, /Перейти в каталог/i)).click();
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(page.getByRole("heading", { name: /Всё для вашей кухни/ })).toBeVisible();
  const nav = await primaryNav(page);
  await expect(nav.getByRole("link", { name: "Каталог" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Корзина" })).toBeVisible();

  await page.goto("/");
  const guestNav = page.locator(".public-header nav#primary-nav");
  await expect(guestNav).toBeVisible();
  await guestNav.getByRole("link", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/account/);
  if (usesLocalAuthMock) {
    await expect(page.getByLabel("Email")).toBeVisible();
  } else {
    await expect(
      page.getByRole("heading", { name: /Подключите тестовый Supabase/i }),
    ).toBeVisible();
  }
});

test("registration offers Я клиент / Я поставщик without preselection or auth side effects", async ({
  page,
}) => {
  test.skip(
    !usesLocalAuthMock,
    "Uses the local Supabase auth mock from e2e:ci; no real account is created.",
  );

  let signupBody: Record<string, unknown> | null = null;
  await mockAuthEndpoint(page, (pathname, requestBody) => {
    if (pathname.endsWith("/auth/v1/signup")) {
      signupBody = requestBody;
      return {
        status: 200,
        body: {
          user: {
            id: "00000000-0000-4000-8000-000000000404",
            aud: "authenticated",
            role: "authenticated",
            email: requestBody.email,
            app_metadata: { provider: "email", providers: ["email"] },
            user_metadata: {},
            identities: [],
          },
          session: null,
        },
      };
    }
    return { status: 401, body: { message: "Missing authorization header" } };
  });

  await page.goto("/account");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page.getByText(/не меняет права/i)).toBeVisible();

  const client = await roleOption(page, "Я клиент");
  const supplier = await roleOption(page, "Я поставщик");
  await expectUnselected(client);
  await expectUnselected(supplier);

  // Keyboard-only choice must work and must not silently preselect an option.
  await client.locator.focus();
  await expect(client.locator).toBeFocused();
  await page.keyboard.press("ArrowDown");
  if (!(await isSelected(client)) && !(await isSelected(supplier))) {
    await page.keyboard.press("Space");
  }
  await expect
    .poll(async () => (await isSelected(client)) || (await isSelected(supplier)))
    .toBe(true);

  await supplier.locator.click();
  await expectSelected(supplier);
  await expectUnselected(client);

  await page.getByLabel("Email").fill(SIGNUP_EMAIL);
  await page.getByLabel("Пароль").fill("test-password-123");
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();
  await expect(page.getByText(/Регистрация отправлена/)).toBeVisible();

  expect(signupBody).toMatchObject({
    email: SIGNUP_EMAIL,
    password: "test-password-123",
  });
  // The choice is a UX hint only: no authorization flag is sent to Auth.
  expect(signupBody).not.toHaveProperty("organization_type");
  expect(signupBody).not.toHaveProperty("role");
  await expect(page.getByRole("heading", { name: "Рабочее пространство" })).toHaveCount(
    0,
  );
});

test("buyer and supplier menus expose only their own demo sections", async ({ page }) => {
  await switchPersona(page, /Айдос — владелец кафе/i);
  await navTo(page, "Каталог");
  const buyerNav = await primaryNav(page);
  for (const name of [
    "Каталог",
    "Корзина",
    "Закупки",
    "Списки",
    "Документы",
    "Уведомления",
  ]) {
    await expect(buyerNav.getByRole("link", { name })).toBeVisible();
  }
  await expect(buyerNav.getByRole("link", { name: "Мой каталог" })).toHaveCount(0);
  await expect(buyerNav.getByRole("link", { name: "Заявки" })).toHaveCount(0);
  await expect(buyerNav.getByRole("link", { name: "Условия и зоны" })).toHaveCount(0);
  await expect(buyerNav.getByRole("link", { name: /Кабинет оператора/ })).toHaveCount(0);
  await expect(buyerNav.getByRole("link", { name: "Журнал" })).toHaveCount(0);

  await switchPersona(page, /Альфа — оператор каталога/i);
  const supplierNav = await primaryNav(page);
  for (const name of [
    "Обзор",
    "Заявки",
    "Мой каталог",
    "Импорт",
    "Условия и зоны",
    "Профиль",
  ]) {
    await expect(supplierNav.getByRole("link", { name })).toBeVisible();
  }
  for (const name of ["Корзина", "Списки", "Закупки", "Документы", "Уведомления"]) {
    await expect(supplierNav.getByRole("link", { name })).toHaveCount(0);
  }
  await expect(supplierNav.getByRole("link", { name: /Кабинет оператора/ })).toHaveCount(
    0,
  );
});

test("admin menu is limited to the trusted platform persona", async ({ page }) => {
  await switchPersona(page, /Модератор платформы/i);
  await navTo(page, "Кабинет оператора");
  const nav = await primaryNav(page);
  await expect(nav.getByRole("link", { name: /Кабинет оператора/ })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Журнал" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Мой каталог" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Заявки" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Корзина" })).toHaveCount(0);
  // "platform admin" is deliberately absent from the schema and the UI.
  await expect(page.getByText(/platform admin/i)).toHaveCount(0);
});

test("demo admin route gives an untrusted persona a safe refusal", async ({ page }) => {
  await switchPersona(page, /Айдос — владелец кафе/i);
  await clientNavigate(page, "/operator");
  await expect(
    page.getByText(/Текущая демо-роль не имеет доступа к кабинету оператора/),
  ).toBeVisible();
  await expect(page.getByText(/Очередь демо-поставщиков/)).toHaveCount(0);

  await clientNavigate(page, "/operator/audit");
  await expect(page.getByText(/Доступ к журналу ограничен \(демо\)/)).toBeVisible();

  await clientNavigate(page, "/");
  await switchPersona(page, /Модератор платформы/i);
  await clientNavigate(page, "/operator");
  await expect(
    page.getByRole("heading", { name: /Кабинет оператора \(демо\)/ }),
  ).toBeVisible();
});

test("account moderation queue is hidden from a non-trusted role", async ({ page }) => {
  test.skip(!usesLocalAuthMock, "Runs only with the local mocked Supabase build.");
  const state = await installAccountMocks(page, false);
  await signInAccount(page);
  await openAccountAdminSection(page);

  await expect(
    page.getByRole("heading", { name: "Очередь проверки поставщиков" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Одобрить|Отклонить/ })).toHaveCount(0);
  await expect(page.getByText(/доверенной серверной роли/i)).toBeVisible();
  expect(state.moderatorChecks).toBeGreaterThan(0);
});

test("trusted local moderator sees the queue with an honest limitation", async ({
  page,
}) => {
  test.skip(!usesLocalAuthMock, "Runs only with the local mocked Supabase build.");
  const state = await installAccountMocks(page, true);
  await signInAccount(page);
  await openAccountAdminSection(page);

  await expect(
    page.getByRole("heading", { name: "Очередь проверки поставщиков" }),
  ).toBeVisible();
  await expect(page.getByText("Synthetic pending supplier")).toBeVisible();
  await expect(page.getByText(/не юридическая верификация/i)).toBeVisible();
  await expect(page.getByText(/platform admin/i)).toHaveCount(0);
  expect(state.moderatorChecks).toBeGreaterThan(0);
});

test("mobile 320px reflow, menu keyboard, focus return and alert stay intact", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "mobile-chromium",
    "Reflow and keyboard/focus pass runs in the mobile Chromium project.",
  );
  await page.setViewportSize({ width: 320, height: 700 });
  await expectNoHorizontalOverflow(page, "landing 320px");

  // The guest header keeps only the brand and two actions at this width; the
  // workspace keeps its menu, which must stay keyboard operable and reflow.
  await (await findCta(page, /Перейти в каталог/i)).click();
  await expect(page).toHaveURL(/\/catalog$/);
  const toggle = page.getByRole("button", { name: "Меню" });
  await expect(toggle).toBeVisible();
  await toggle.focus();
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.locator("nav#primary-nav").getByRole("link", { name: "Каталог" }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page, "expanded workspace menu 320px");
  await page.goto("/");

  test.skip(
    !usesLocalAuthMock,
    "Registration/login mocks require the local e2e:ci build.",
  );
  await mockAuthEndpoint(page, (pathname) => {
    if (pathname.endsWith("/auth/v1/token")) {
      return {
        status: 400,
        body: { code: "invalid_credentials", message: "Invalid login credentials" },
      };
    }
    return { status: 401, body: { message: "Missing authorization header" } };
  });
  await (await findCta(page, /Войти/)).click();
  await expect(
    page.getByRole("heading", { name: "Вход в HoReCa Marketplace" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  const client = await roleOption(page, "Я клиент");
  const supplier = await roleOption(page, "Я поставщик");
  await expectUnselected(client);
  await expectUnselected(supplier);
  await expectNoHorizontalOverflow(page, "registration roles 320px");

  await page.getByRole("button", { name: "Войти" }).first().click();
  const email = page.getByLabel("Email");
  const password = page.getByLabel("Пароль");
  await email.focus();
  await expect(email).toBeFocused();
  await page.keyboard.type(ACCOUNT_EMAIL);
  await page.keyboard.press("Tab");
  await expect(password).toBeFocused();
  await page.keyboard.type("synthetic-wrong-password");
  await page.keyboard.press("Enter");

  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(/Не удалось/);
  await expect
    .poll(
      async () =>
        page.evaluate(
          () =>
            document.activeElement instanceof HTMLButtonElement &&
            document.activeElement.type === "submit",
        ),
      { timeout: 10_000 },
    )
    .toBe(true);
  await expect(page.getByRole("heading", { name: "Рабочее пространство" })).toHaveCount(
    0,
  );
  await expectNoHorizontalOverflow(page, "login error 320px");

  await page.setViewportSize({ width: 375, height: 812 });
  await expectNoHorizontalOverflow(page, "login error 375px");
});

test("mobile catalog filter disclosure exposes the supplier filter", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navTo(page, "Каталог");

  const toggle = page.getByRole("button", { name: "Фильтры" });
  await expect(toggle).toBeVisible();
  await expect(page.locator("#catalog-filter-panel")).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");

  const panel = page.locator("#catalog-filter-panel");
  await expect(panel).toBeVisible();
  await panel.getByRole("radio", { name: "Поставщик «Гамма» (демо)" }).check();
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.getByRole("article", { name: /Мука пшеничная/ })).toHaveCount(0);

  await panel.getByRole("radio", { name: "Все поставщики" }).check();
  await expect(page.getByRole("article", { name: /Мука пшеничная/ })).toBeVisible();
});

test("mobile buyer footer stays clickable above the fixed tab bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navTo(page, "Каталог");

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const footerLink = page
    .locator(".workspace-footer")
    .getByRole("link", { name: "О проекте" });
  await expect(footerLink).toBeVisible();
  await footerLink.click();
  await expect(page).toHaveURL(/\/about$/);
});

test("workspace menu is a keyboard-safe modal drawer on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navTo(page, "Каталог");

  const toggle = page.locator(".workspace-menu");
  const drawer = page.locator("#workspace-sidebar");
  await expect(toggle).toBeVisible();
  await expect(drawer).toBeHidden();

  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(drawer).toBeVisible();
  // Screen readers must see the open overlay as a modal dialog, not as the
  // permanent desktop sidebar.
  await expect(drawer).toHaveAttribute("role", "dialog");
  await expect(drawer).toHaveAttribute("aria-modal", "true");
  await expect
    .poll(() => drawer.evaluate((el) => el.contains(document.activeElement)))
    .toBe(true);

  for (let index = 0; index < 15; index += 1) await page.keyboard.press("Tab");
  await expect
    .poll(() => drawer.evaluate((el) => el.contains(document.activeElement)))
    .toBe(true);

  // Widening past the breakpoint returns the permanent sidebar: the Tab trap
  // and modal semantics must disappear with it.
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect
    .poll(() => drawer.evaluate((el) => el.getAttribute("aria-modal")))
    .toBeNull();
  await drawer.getByRole("link", { name: "О проекте" }).focus();
  await page.keyboard.press("Tab");
  await expect
    .poll(() => drawer.evaluate((el) => el.contains(document.activeElement)))
    .toBe(false);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(drawer).toHaveAttribute("aria-modal", "true");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(toggle).toBeFocused();
});

test("axe WCAG 2.1 A/AA gate covers landing, roles and role-aware menus", async ({
  page,
}) => {
  test.setTimeout(90_000);
  test.skip(!usesLocalAuthMock, "Runs only with the local mocked Supabase build.");

  await expectNoA11yViolations(page, "redesign landing");

  await page.goto("/account");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  const client = await roleOption(page, "Я клиент");
  await expect(client.locator).toBeVisible();
  await expectNoA11yViolations(page, "registration with role choice");

  await page.goto("/");
  await switchPersona(page, /Айдос — владелец кафе/i);
  await navTo(page, "Каталог");
  await primaryNav(page);
  await expectNoA11yViolations(page, "buyer menu");

  await switchPersona(page, /Альфа — оператор каталога/i);
  await navTo(page, "Обзор");
  await primaryNav(page);
  await expectNoA11yViolations(page, "supplier menu");

  await switchPersona(page, /Модератор платформы/i);
  await navTo(page, "Кабинет оператора");
  await primaryNav(page);
  await expectNoA11yViolations(page, "admin menu");
});

test("full disclosure lives on /about, not on working screens", async ({ page }) => {
  for (const path of ["/", "/demo", "/operator"]) {
    await page.goto(path);
    expect(await page.locator(".notice-demo").count(), `no banner on ${path}`).toBe(0);
  }
  await page.goto("/about");
  await expect(
    page.getByRole("heading", { name: "Закупки — рабочий процесс." }),
  ).toBeVisible();
  await page.getByText("Можно ли оплатить или заказать доставку?").click();
  await expect(
    page.getByText(/В этом прототипе нет оплат, реальных заявок, сообщений и доставки/),
  ).toBeVisible();
  await page.getByText("Какие товары доступны?").click();
  await expect(page.getByText(/вымышленные примеры товаров/)).toBeVisible();
});
