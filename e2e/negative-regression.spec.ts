import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * Negative / regression scenarios for the locally working slice.
 *
 * Two surfaces are covered:
 *  - the client-only demo path (in-memory seed, persona switcher);
 *  - the opt-in local account path, with the same synthetic Supabase mocks the
 *    other account E2E specs use. The mock never contacts a real service.
 *
 * No real orders, payments, deliveries, messages or external requests are made.
 * Assertions target the *absence* of a false success as much as visible UI.
 */

const LOCAL_SUPABASE_URL = "http://127.0.0.1:4173";
const MOCK_PUBLISHABLE_KEY = "sb_publishable_playwright-test-key";
const usesLocalAuthMock =
  process.env.VITE_SUPABASE_URL === LOCAL_SUPABASE_URL &&
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY === MOCK_PUBLISHABLE_KEY;

const observedAt = new Date().toISOString();
const priceValidUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

// Buyer account fixture (all synthetic UUIDs).
const BUYER_USER_ID = "00000000-0000-4000-8000-000000000201";
const BUYER_ORG_ID = "00000000-0000-4000-8000-000000000202";
const FOREIGN_ORG_ID = "00000000-0000-4000-8000-000000000203";
const BUYER_LOCATION_ID = "00000000-0000-4000-8000-000000000204";
const BUYER_OFFER_ID = "00000000-0000-4000-8000-000000000205";
const BUYER_CART_ID = "00000000-0000-4000-8000-000000000206";
const BUYER_CART_ITEM_ID = "00000000-0000-4000-8000-000000000207";
const BUYER_SUPPLIER_ID = "00000000-0000-4000-8000-000000000208";
const BUYER_REQUEST_ID = "00000000-0000-4000-8000-000000000209";

// Supplier account fixture (all synthetic UUIDs).
const SUPPLIER_USER_ID = "00000000-0000-4000-8000-000000000301";
const SUPPLIER_ORG_ID = "00000000-0000-4000-8000-000000000302";
const FOREIGN_SUPPLIER_ORG_ID = "00000000-0000-4000-8000-000000000303";
const SUBORDER_ID = "00000000-0000-4000-8000-000000000304";
const SUBORDER_LINE_ID = "00000000-0000-4000-8000-000000000305";
const SUBORDER_EVENT_ID = "00000000-0000-4000-8000-000000000306";

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requestBody(route: Route): Record<string, unknown> {
  const raw = route.request().postData();
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  return isJsonObject(parsed) ? parsed : {};
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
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

async function mockAuth(page: Page, user: Record<string, unknown>): Promise<void> {
  await page.route(`${LOCAL_SUPABASE_URL}/auth/v1/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/token")) {
      await fulfillJson(route, {
        access_token: "mock-access-token",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "mock-refresh-token",
        user,
      });
      return;
    }
    if (url.pathname.endsWith("/user")) {
      await fulfillJson(route, user);
      return;
    }
    await fulfillJson(route, {});
  });
}

async function navTo(page: Page, name: string): Promise<void> {
  const toggle = page.getByRole("button", { name: "Меню" });
  if (await toggle.isVisible()) {
    const nav = page.locator("nav#primary-nav");
    if (!(await nav.isVisible())) await toggle.click();
  }
  await page
    .locator("nav#primary-nav")
    .getByRole("link", { name, exact: false })
    .first()
    .click();
}

async function switchPersona(page: Page, match: RegExp): Promise<void> {
  const select = page.getByLabel("Выбор демонстрационной роли");
  const options = select.locator("option");
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    const text = await options.nth(i).textContent();
    if (text && match.test(text)) {
      const value = await options.nth(i).getAttribute("value");
      if (value) await select.selectOption(value);
      return;
    }
  }
  throw new Error(`Persona not found for ${match}`);
}

/** Client-side route change that keeps the in-memory demo state intact. */
async function clientNavigate(page: Page, path: string): Promise<void> {
  await page.evaluate((nextPath) => {
    const current = (window.history.state ?? {}) as { idx?: number };
    const idx = (current.idx ?? 0) + 1;
    window.history.pushState({ ...current, idx }, "", nextPath);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { documentWidth, viewportWidth } = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(documentWidth).toBeLessThanOrEqual(viewportWidth);
}

const buyerUser = {
  id: BUYER_USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: "e2e.negative.buyer@example.test",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  identities: [],
  email_confirmed_at: observedAt,
};

const supplierUser = {
  id: SUPPLIER_USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: "e2e.negative.supplier@example.test",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  identities: [],
  email_confirmed_at: observedAt,
};

interface BuyerMockState {
  readonly submitCalls: {
    readonly organizationId: string;
    readonly cartId: string;
    readonly idempotencyKey: string;
  }[];
}

interface BuyerMockOptions {
  readonly offers?: readonly Record<string, unknown>[];
  readonly carts?: readonly Record<string, unknown>[];
  readonly cartItems?: readonly Record<string, unknown>[];
  readonly lists?: readonly Record<string, unknown>[];
  readonly listItems?: readonly Record<string, unknown>[];
}

const defaultBuyerOffer: Record<string, unknown> = {
  id: BUYER_OFFER_ID,
  supplier_organization_id: BUYER_SUPPLIER_ID,
  product_id: null,
  supplier_sku: "NEG-FLOUR",
  title: "E2E negative flour",
  category: "Food",
  sell_unit_label: "bag",
  units_per_sell_unit: 1,
  pack_amount: 5,
  pack_base_unit: "kg",
  price_amount: 12.5,
  currency: "KZT",
  moq: 2,
  order_step: 1,
  availability: "in_stock",
  price_valid_until: priceValidUntil,
  is_published: true,
  price_observed_at: observedAt,
  availability_observed_at: observedAt,
  version: 1,
  created_at: observedAt,
  updated_at: observedAt,
};

const defaultBuyerCart: Record<string, unknown> = {
  id: BUYER_CART_ID,
  organization_id: BUYER_ORG_ID,
  buyer_location_id: BUYER_LOCATION_ID,
  source_list_name: "Negative regression cart",
  created_by: BUYER_USER_ID,
  created_at: "2026-11-24T00:00:01.000Z",
  submitted_at: null,
};

const defaultBuyerCartItem: Record<string, unknown> = {
  id: BUYER_CART_ITEM_ID,
  organization_id: BUYER_ORG_ID,
  cart_id: BUYER_CART_ID,
  catalog_offer_id: BUYER_OFFER_ID,
  quantity: 2,
  catalog_offer_version: 1,
  created_at: observedAt,
  updated_at: observedAt,
};

async function installBuyerMocks(
  page: Page,
  options: BuyerMockOptions = {},
): Promise<BuyerMockState> {
  await mockAuth(page, buyerUser);
  const submitCalls: BuyerMockState["submitCalls"] = [];
  const offers = options.offers ?? [defaultBuyerOffer];
  const carts = options.carts ?? [defaultBuyerCart];
  const cartItems = options.cartItems ?? [defaultBuyerCartItem];
  const lists = options.lists ?? [];
  const listItems = options.listItems ?? [];

  await page.route(`${LOCAL_SUPABASE_URL}/rest/v1/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;

    if (pathname.includes("/rpc/")) {
      if (pathname.endsWith("/create_buyer_procurement_request")) {
        const body = requestBody(route);
        submitCalls.push({
          organizationId: stringValue(body.p_organization_id),
          cartId: stringValue(body.p_cart_id),
          idempotencyKey: stringValue(body.p_idempotency_key),
        });
        await fulfillJson(route, BUYER_REQUEST_ID);
        return;
      }
      if (pathname.endsWith("/is_platform_moderator")) {
        await fulfillJson(route, false);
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
            id: BUYER_ORG_ID,
            name: "E2E negative buyer",
            organization_type: "buyer",
            created_by: BUYER_USER_ID,
            created_at: observedAt,
          },
        ],
        organization_memberships: [{ organization_id: BUYER_ORG_ID, role: "buyer" }],
        buyer_locations: [
          {
            id: BUYER_LOCATION_ID,
            organization_id: BUYER_ORG_ID,
            name: "Own kitchen",
            address: "Synthetic address",
            delivery_zone: "Warsaw",
            created_at: observedAt,
          },
        ],
        supplier_profiles: [
          {
            organization_id: BUYER_SUPPLIER_ID,
            display_name: "Synthetic supplier",
            verification_status: "approved",
            created_at: observedAt,
          },
        ],
        catalog_offers: offers,
        buyer_procurement_lists: lists,
        buyer_procurement_list_items: listItems,
        buyer_draft_carts: carts,
        buyer_draft_cart_items: cartItems,
        buyer_procurement_requests: [],
        buyer_procurement_request_lines: [],
      };
      await fulfillJson(route, rowsByTable[table] ?? []);
      return;
    }
    await fulfillJson(route, []);
  });
  return { submitCalls };
}

async function signInAccount(page: Page, email: string): Promise<void> {
  await page.goto("/account");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill("synthetic-e2e-password");
  await page.getByRole("button", { name: "Войти" }).last().click();
  await expect(page.getByRole("heading", { name: "Рабочее пространство" })).toBeVisible();
}

interface SupplierMockState {
  readonly listCalls: { readonly organizationId: string }[];
  readonly acceptCalls: {
    readonly organizationId: string;
    readonly suborderId: string;
    readonly expectedVersion: number;
    readonly idempotencyKey: string;
  }[];
  readonly persistedChanges: number;
}

interface SupplierMockOptions {
  /** Simulate a lost response after the first accept was already persisted. */
  readonly ambiguousFirstAccept?: boolean;
}

async function installSupplierMocks(
  page: Page,
  options: SupplierMockOptions = {},
): Promise<SupplierMockState> {
  await mockAuth(page, supplierUser);
  const listCalls: SupplierMockState["listCalls"] = [];
  const acceptCalls: SupplierMockState["acceptCalls"] = [];
  const receipts = new Map<string, Record<string, unknown>>();
  let persistedChanges = 0;
  let failNext = options.ambiguousFirstAccept === true;
  let row: Record<string, unknown> = {
    supplier_suborder_id: SUBORDER_ID,
    status: "awaiting_supplier",
    workflow_version: 1,
    current_terms_version: 1,
    terms_reason: "Synthetic current terms only",
    response_deadline_at: null,
    created_at: observedAt,
    updated_at: observedAt,
    lines: [
      {
        buyer_request_line_id: SUBORDER_LINE_ID,
        title: "Synthetic own line",
        sell_unit_label: "bag",
        units_per_sell_unit: 1,
        pack_amount: "5.000",
        pack_base_unit: "kg",
        quantity: 4,
        price_amount: "18.2500",
        currency: "PLN",
      },
    ],
  };

  await page.route(`${LOCAL_SUPABASE_URL}/rest/v1/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;

    if (pathname.includes("/rpc/")) {
      if (pathname.endsWith("/list_supplier_suborders")) {
        const body = requestBody(route);
        const organizationId = stringValue(body.p_supplier_organization_id);
        listCalls.push({ organizationId });
        // The mock enforces the same boundary as the RPC: a foreign org id
        // never receives another supplier's row.
        await fulfillJson(route, organizationId === SUPPLIER_ORG_ID ? [row] : []);
        return;
      }
      if (pathname.endsWith("/accept_supplier_suborder")) {
        const body = requestBody(route);
        const organizationId = stringValue(body.p_supplier_organization_id);
        const suborderId = stringValue(body.p_supplier_suborder_id);
        const key = stringValue(body.p_idempotency_key);
        acceptCalls.push({
          organizationId,
          suborderId,
          expectedVersion: Number(body.p_expected_version),
          idempotencyKey: key,
        });
        if (organizationId !== SUPPLIER_ORG_ID || suborderId !== SUBORDER_ID) {
          await route.fulfill({
            status: 403,
            contentType: "application/json",
            body: JSON.stringify({ code: "42501", message: "Synthetic tenant boundary" }),
          });
          return;
        }
        const replay = receipts.get(key);
        if (replay) {
          await fulfillJson(route, replay);
          return;
        }
        row = {
          ...row,
          status: "supplier_accepted",
          workflow_version: 2,
          updated_at: new Date().toISOString(),
        };
        const receipt: Record<string, unknown> = {
          supplier_suborder_id: SUBORDER_ID,
          status: "supplier_accepted",
          workflow_version: 2,
          current_terms_version: 1,
          event_id: SUBORDER_EVENT_ID,
          replayed: false,
        };
        receipts.set(key, receipt);
        persistedChanges += 1;
        if (failNext) {
          failNext = false;
          await route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ message: "synthetic lost response after commit" }),
          });
          return;
        }
        await fulfillJson(route, receipt);
        return;
      }
      if (pathname.endsWith("/is_platform_moderator")) {
        await fulfillJson(route, false);
        return;
      }
      await fulfillJson(route, []);
      return;
    }

    if (request.method() === "GET") {
      const table = pathname.split("/").at(-1) ?? "";
      const rowsByTable: Record<string, unknown[]> = {
        organizations: [
          {
            id: SUPPLIER_ORG_ID,
            name: "E2E negative supplier",
            organization_type: "supplier",
            created_by: SUPPLIER_USER_ID,
            created_at: observedAt,
          },
        ],
        organization_memberships: [{ organization_id: SUPPLIER_ORG_ID, role: "owner" }],
        supplier_profiles: [
          {
            organization_id: SUPPLIER_ORG_ID,
            display_name: "Synthetic own supplier",
            verification_status: "approved",
            created_at: observedAt,
          },
        ],
        buyer_locations: [],
        catalog_offers: [],
        buyer_procurement_lists: [],
        buyer_procurement_list_items: [],
        buyer_draft_carts: [],
        buyer_draft_cart_items: [],
      };
      await fulfillJson(route, rowsByTable[table] ?? []);
      return;
    }
    await fulfillJson(route, []);
  });

  return {
    listCalls,
    acceptCalls,
    get persistedChanges() {
      return persistedChanges;
    },
  };
}

/** Basket -> review -> consent -> submit (demo), mirroring the product flow. */
async function submitViaReview(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Проверить закупку" }).click();
  await page
    .getByRole("checkbox", {
      name: "Я проверил товары, количество и условия по группам",
    })
    .check();
  await page.getByRole("button", { name: "Отправить (демо)" }).click();
}

test.describe("tenant isolation in the client-only demo path", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("another buyer org never sees the first org's procurement or basket", async ({
    page,
  }) => {
    const cafe = /владелец кафе/i;
    await switchPersona(page, cafe);
    await navTo(page, "Корзина");
    await expect(page.getByRole("button", { name: "Проверить закупку" })).toBeEnabled();
    await submitViaReview(page);
    await navTo(page, "Закупки");
    const parentHeading = page
      .locator("main#main h2")
      .filter({ hasText: "Родительская закупка" })
      .first();
    await expect(parentHeading).toBeVisible();
    const parentText = await parentHeading.textContent();
    const parentId = parentText?.split(":").at(-1)?.trim() ?? "";
    expect(parentId).not.toBe("");
    await expect(page.getByText(/Поставщик «Альфа» \(демо\)/).first()).toBeVisible();

    // A different buyer organisation has its own empty tenant scope.
    await switchPersona(page, /отель «степь»/i);
    await navTo(page, "Закупки");
    await expect(
      page.getByText("Закупок пока нет (демо). Соберите корзину и отправьте её."),
    ).toBeVisible();
    await expect(page.getByText(parentId)).toHaveCount(0);
    await navTo(page, "Корзина");
    await expect(page.getByText(/Поставщик «Альфа» \(демо\)/)).toHaveCount(0);
    await expect(page.getByText(/Поставщик «Бета» \(демо\)/)).toHaveCount(0);

    // Guessing the parent id while state is still in memory shows a safe
    // not-found, with no foreign supplier/location data in the detail view.
    await clientNavigate(page, `/procurement/${parentId}`);
    await expect(
      page.getByText("Закупка не найдена или недоступна (демо)."),
    ).toBeVisible();
    await expect(page.getByText(/Поставщик «Альфа» \(демо\)/)).toHaveCount(0);
    await expect(page.getByText(/Демо-кафе «Тулпар»/)).toHaveCount(0);
  });

  test("supplier workspace shows only its own suborder id", async ({ page }) => {
    await switchPersona(page, /владелец кафе/i);
    await navTo(page, "Корзина");
    await submitViaReview(page);
    await navTo(page, "Закупки");
    await page.getByRole("link", { name: "Открыть" }).first().click();
    const heading = page.locator("#suborder-heading");
    await expect(heading).toBeVisible();
    const headingText = await heading.textContent();
    const alphaSubId = headingText?.match(/sub-[\w-]+/)?.[0] ?? "";
    expect(alphaSubId).not.toBe("");
    await expect(page.getByText(/Поставщик «Альфа» \(демо\)/).first()).toBeVisible();

    await switchPersona(page, /Бета — владелец витрины/i);
    await navTo(page, "Кабинет поставщика");
    const main = page.locator("main#main");
    // Beta's demo line is held back by low_stock, so its inbox is honestly
    // empty; in any case Alpha's suborder id must never leak into this branch.
    await expect(
      main.getByRole("heading", { name: "Кабинет поставщика (демо)" }),
    ).toBeVisible();
    await expect(main.getByText(/Входящих демо-подзаказов нет/)).toBeVisible();
    await expect(main.getByText(alphaSubId)).toHaveCount(0);
    await expect(main.getByText(/Поставщик «Альфа» \(демо\)/)).toHaveCount(0);
  });
});

test.describe("negative account flows with the local Supabase mock", () => {
  test("stale price/availability and expired validity block submit without false success", async ({
    page,
  }) => {
    test.skip(
      !usesLocalAuthMock,
      "Runs only against the local, mocked Supabase build used by e2e:ci.",
    );
    const staleOffer: Record<string, unknown> = {
      ...defaultBuyerOffer,
      price_observed_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
      availability_observed_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
      price_valid_until: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    };
    const state = await installBuyerMocks(page, { offers: [staleOffer] });
    await signInAccount(page, buyerUser.email);

    const cart = page
      .locator(".draft-cart-card")
      .filter({ hasText: "Negative regression cart" });
    await expect(cart.locator(".draft-cart-review")).toContainText(
      "Цена наблюдалась более 24 часов назад; нужна актуализация.",
    );
    await expect(cart.locator(".draft-cart-review")).toContainText(
      "Срок действия цены истёк; нужна новая цена.",
    );
    await expect(cart.locator(".draft-cart-review")).toContainText(
      "Наблюдение о наличии старше 24 часов; наличие нужно уточнить.",
    );
    await expect(
      cart.getByRole("button", { name: "Создать запрос закупки" }),
    ).toBeDisabled();
    expect(state.submitCalls).toHaveLength(0);
    await expect(page.locator(".buyer-request-card")).toHaveCount(0);
  });

  test("changed offer version blocks submit before any request RPC", async ({ page }) => {
    test.skip(
      !usesLocalAuthMock,
      "Runs only against the local, mocked Supabase build used by e2e:ci.",
    );
    const changedOffer: Record<string, unknown> = { ...defaultBuyerOffer, version: 2 };
    const state = await installBuyerMocks(page, { offers: [changedOffer] });
    await signInAccount(page, buyerUser.email);

    const cart = page
      .locator(".draft-cart-card")
      .filter({ hasText: "Negative regression cart" });
    await expect(cart.locator(".draft-cart-review")).toContainText(
      "Версия предложения изменилась: в корзине 1, сейчас 2; цену и условия нужно проверить заново.",
    );
    await expect(cart.locator(".draft-cart-review")).toContainText("заблокировано: 1");
    await expect(
      cart.getByRole("button", { name: "Создать запрос закупки" }),
    ).toBeDisabled();
    expect(state.submitCalls).toHaveLength(0);
    await expect(page.locator(".buyer-request-card")).toHaveCount(0);
  });

  test("a leaked foreign-org cart is flagged, not presented as sendable", async ({
    page,
  }) => {
    test.skip(
      !usesLocalAuthMock,
      "Runs only against the local, mocked Supabase build used by e2e:ci.",
    );
    const foreignCart: Record<string, unknown> = {
      ...defaultBuyerCart,
      organization_id: FOREIGN_ORG_ID,
    };
    const foreignItem: Record<string, unknown> = {
      ...defaultBuyerCartItem,
      organization_id: FOREIGN_ORG_ID,
    };
    const state = await installBuyerMocks(page, {
      carts: [foreignCart],
      cartItems: [foreignItem],
    });
    await signInAccount(page, buyerUser.email);

    const cart = page
      .locator(".draft-cart-card")
      .filter({ hasText: "Negative regression cart" });
    await expect(
      cart.getByText(
        "Черновая корзина принадлежит другой организации и не может быть отправлена.",
      ),
    ).toBeVisible();
    await expect(
      cart.getByRole("button", { name: "Создать запрос закупки" }),
    ).toHaveCount(0);
    expect(state.submitCalls).toHaveLength(0);
    await expect(page.locator(".buyer-request-card")).toHaveCount(0);
  });

  test("empty catalog, saved lists and requests are stated honestly", async ({
    page,
  }) => {
    test.skip(
      !usesLocalAuthMock,
      "Runs only against the local, mocked Supabase build used by e2e:ci.",
    );
    const state = await installBuyerMocks(page, {
      offers: [],
      carts: [],
      cartItems: [],
    });
    await signInAccount(page, buyerUser.email);

    await expect(
      page.getByText("Пока нет опубликованных предложений одобренных поставщиков."),
    ).toBeVisible();
    await expect(
      page.getByText("В этой организации пока нет сохранённых списков закупок."),
    ).toBeVisible();
    await expect(page.locator(".draft-cart-card")).toHaveCount(0);
    await expect(page.locator(".buyer-request-card")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Создать запрос закупки" }),
    ).toHaveCount(0);
    expect(state.submitCalls).toHaveLength(0);
  });

  test("supplier inbox is scoped to its own org and does not leak foreign rows", async ({
    page,
  }) => {
    test.skip(
      !usesLocalAuthMock,
      "Runs only against the local, mocked Supabase build used by e2e:ci.",
    );
    const state = await installSupplierMocks(page);
    await signInAccount(page, supplierUser.email);

    await expect(
      page.getByRole("heading", { name: "Входящие подзаказы поставщика" }),
    ).toBeVisible();
    await expect(page.getByText("Synthetic own line")).toBeVisible();
    await expect(page.getByText("Synthetic foreign secret line")).toHaveCount(0);
    await expect(page.getByText("Каталог этой организации пока пуст.")).toBeVisible();
    expect(state.listCalls.length).toBeGreaterThan(0);
    expect(state.listCalls.every((call) => call.organizationId === SUPPLIER_ORG_ID)).toBe(
      true,
    );
    expect(
      state.listCalls.some((call) => call.organizationId === FOREIGN_SUPPLIER_ORG_ID),
    ).toBe(false);
  });

  test("retry after an ambiguous accept reuses the idempotency key and persists once", async ({
    page,
  }) => {
    test.skip(
      !usesLocalAuthMock,
      "Runs only against the local, mocked Supabase build used by e2e:ci.",
    );
    const state = await installSupplierMocks(page, { ambiguousFirstAccept: true });
    await signInAccount(page, supplierUser.email);

    await expect(
      page.getByRole("heading", { name: "Входящие подзаказы поставщика" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Принять условия" }).click();
    await expect(
      page.getByText(
        "Не удалось выполнить действие. Обновите данные и проверьте подключение.",
      ),
    ).toBeVisible();
    expect(state.persistedChanges).toBe(1);

    await page.getByRole("button", { name: "Принять условия" }).click();
    await expect(
      page.getByText(/Текущий статус: Поставщик принял условия/),
    ).toBeVisible();
    expect(state.acceptCalls).toHaveLength(2);
    expect(state.acceptCalls[0]?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/i);
    expect(state.acceptCalls[1]?.idempotencyKey).toBe(
      state.acceptCalls[0]?.idempotencyKey,
    );
    expect(
      state.acceptCalls.every((call) => call.organizationId === SUPPLIER_ORG_ID),
    ).toBe(true);
    expect(state.acceptCalls.every((call) => call.expectedVersion === 1)).toBe(true);
    expect(state.persistedChanges).toBe(1);
    await expect(page.locator(".supplier-suborder-list-item")).toContainText("Версия 2");
    await expect(page.locator(".supplier-suborder-list-item")).toHaveCount(1);
  });

  test("login error is announced, keeps focus on submit and fits a 320px viewport", async ({
    page,
  }) => {
    test.skip(
      !usesLocalAuthMock,
      "Runs only against the local, mocked Supabase build used by e2e:ci.",
    );
    await page.route(`${LOCAL_SUPABASE_URL}/auth/v1/**`, async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/token")) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            code: "invalid_credentials",
            message: "Invalid login credentials",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ message: "Missing authorization header" }),
      });
    });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/account");
    await expect(
      page.getByRole("heading", { name: "Вход в HoReCa Marketplace" }),
    ).toBeVisible();

    const email = page.getByLabel("Email");
    const password = page.getByLabel("Пароль");
    await email.focus();
    await expect(email).toBeFocused();
    await page.keyboard.type(buyerUser.email);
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
        { timeout: 20_000 },
      )
      .toBe(true);
    await expect(page.getByRole("heading", { name: "Рабочее пространство" })).toHaveCount(
      0,
    );
    await expectNoHorizontalOverflow(page);
  });
});
