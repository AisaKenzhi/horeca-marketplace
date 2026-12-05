// @vitest-environment jsdom
import { useEffect } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProvider, createRepository, useApp } from "@/app/store";
import { DEMO_NOW, memberships } from "@/data/seed";
import type { Repository } from "@/data/repository";
import { asSuborderId, type SuborderId } from "@/domain/ids";
import { CSV_TEMPLATE, IMPORT_COLUMNS } from "@/domain/catalogImport";
import { money } from "@/domain/money";
import { SupplierOverview } from "@/features/supplier/SupplierOverview";
import { SupplierOrders } from "@/features/supplier/SupplierOrders";
import { SupplierOrderDetail } from "@/features/supplier/SupplierOrderDetail";
import { SupplierFulfillment } from "@/features/supplier/SupplierFulfillment";
import { SupplierCatalog } from "@/features/supplier/SupplierCatalog";
import { SupplierOfferEdit } from "@/features/supplier/SupplierOfferEdit";
import { SupplierImport } from "@/features/supplier/SupplierImport";
import { SupplierConditions } from "@/features/supplier/SupplierConditions";
import { SupplierProfilePage } from "@/features/supplier/SupplierProfilePage";
import { SupplierMobileNav } from "@/features/supplier/SupplierMobileNav";

/**
 * DESIGN-SUPPLIER-01 surface tests.
 *
 * These prove the local tenant boundary of the supplier shell: a foreign
 * suborder/offer id renders the same safe not-found state, the acting role's
 * permissions gate the actions, and a proposal never becomes the agreed terms
 * before the buyer accepts it. All data is synthetic seed data.
 */

const ALPHA_ORDER = "mem-sup-alpha-ord";
const ALPHA_CATALOG = "mem-sup-alpha-cat";
const BETA_OWNER = "mem-sup-beta-owner";
const BUYER_OWNER = "mem-buyer-owner";

const ALPHA_OFFER_ID = "off-alpha-flour";

function SwitchTo({ id }: { id: string }): null {
  const { setMembership } = useApp();
  useEffect(() => setMembership(id), [id, setMembership]);
  return null;
}

function renderAt(
  path: string,
  membershipId: string,
  repository: Repository = createRepository(),
): ReturnType<typeof render> {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider repository={repository}>
        <SwitchTo id={membershipId} />
        <Routes>
          <Route path="/supplier" element={<SupplierOverview />} />
          <Route path="/supplier/orders" element={<SupplierOrders />} />
          <Route path="/supplier/orders/:suborderId" element={<SupplierOrderDetail />} />
          <Route
            path="/supplier/orders/:suborderId/fulfillment"
            element={<SupplierFulfillment />}
          />
          <Route path="/supplier/catalog" element={<SupplierCatalog />} />
          <Route path="/supplier/catalog/:offerId" element={<SupplierOfferEdit />} />
          <Route path="/supplier/import" element={<SupplierImport />} />
          <Route path="/supplier/conditions" element={<SupplierConditions />} />
          <Route path="/supplier/profile" element={<SupplierProfilePage />} />
          <Route path="/catalog" element={<p>catalog</p>} />
        </Routes>
      </AppProvider>
    </MemoryRouter>,
  );
}

/** Seed repo plus one submitted Alpha suborder (Beta is held back by the seed). */
function submittedSeed(): { repo: Repository; suborderId: SuborderId } {
  const repo = createRepository();
  const buyer = memberships.find((m) => m.id === BUYER_OWNER)!;
  const { suborderIds } = repo.submitBasket({
    membership: buyer,
    nowIso: DEMO_NOW,
  });
  const rawSuborderId = suborderIds[0];
  if (!rawSuborderId) throw new Error("seed basket did not create a suborder");
  return { repo, suborderId: asSuborderId(rawSuborderId) };
}

async function expectSafeNotFound(): Promise<void> {
  expect(
    await screen.findByRole("heading", { name: "Объект не найден или недоступен" }),
  ).toBeVisible();
  expect(screen.getByText(/Чужие ветки и предложения недоступны/)).toBeVisible();
}

afterEach(() => cleanup());

describe("SupplierOverview — own branch only", () => {
  it("shows Alpha's new request only in Alpha's overview", async () => {
    const { repo, suborderId } = submittedSeed();
    renderAt("/supplier", ALPHA_ORDER, repo);

    expect(
      await screen.findByRole("heading", { name: "Хороший день для новых заявок" }),
    ).toBeVisible();
    const attention = screen.getByRole("region", { name: "Требуют внимания" });
    expect(within(attention).getByText(suborderId)).toBeVisible();
    expect(within(attention).getByRole("link", { name: "Рассмотреть" })).toHaveAttribute(
      "href",
      `/supplier/orders/${suborderId}`,
    );
    expect(screen.queryByText(/Бета/)).not.toBeInTheDocument();
  });

  it("keeps Beta's overview honestly empty and never shows Alpha's id", async () => {
    const { repo, suborderId } = submittedSeed();
    renderAt("/supplier", BETA_OWNER, repo);

    expect(
      await screen.findByRole("heading", { name: "Хороший день для новых заявок" }),
    ).toBeVisible();
    expect(screen.getByText(/Новых демо-заявок нет/)).toBeVisible();
    expect(screen.queryByText(suborderId)).not.toBeInTheDocument();
    expect(screen.queryByText(/Поставщик «Альфа»/)).not.toBeInTheDocument();
  });

  it("refuses a buyer persona with a safe no-access state", async () => {
    renderAt("/supplier", BUYER_OWNER);

    expect(
      await screen.findByRole("heading", { name: "Нет доступа к этому разделу" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "В своё пространство" })).toHaveAttribute(
      "href",
      "/catalog",
    );
  });
});

describe("SupplierOrderDetail — tenant boundary and revision flow", () => {
  it("renders a foreign suborder id as safe not-found without leaking it", async () => {
    const { repo, suborderId } = submittedSeed();
    renderAt(`/supplier/orders/${suborderId}`, BETA_OWNER, repo);

    await expectSafeNotFound();
    expect(screen.queryByText(suborderId)).not.toBeInTheDocument();
    expect(screen.queryByText(/Поставщик «Альфа»/)).not.toBeInTheDocument();
  });

  it("offers per-line revision and confirmation, and refuses a change with no reason", async () => {
    const user = userEvent.setup();
    const { repo, suborderId } = submittedSeed();
    renderAt(`/supplier/orders/${suborderId}`, ALPHA_ORDER, repo);

    expect(
      await screen.findByRole("heading", { name: `Заявка ${suborderId}` }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Подтвердить без изменений" }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Отменить этот подзаказ" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /Предложить редакцию/ }));
    expect(screen.getByText(/Опишите причину изменения/)).toBeVisible();
    // Nothing was written: the request is still awaiting the supplier.
    expect(repo.getState().suborders[0]!.status).toBe("awaiting_supplier");

    // With a reason but no actual edit, point to confirmation instead of
    // sending an empty revision the repository would reject.
    await user.type(screen.getByLabelText("Причина изменения"), "Проверка без правок");
    await user.click(screen.getByRole("button", { name: /Предложить редакцию/ }));
    expect(screen.getByText(/Ничего не изменено/)).toBeVisible();
    expect(repo.getState().suborders[0]!.status).toBe("awaiting_supplier");
  });

  it("confirms without changes without attributing the decision to the buyer", async () => {
    const user = userEvent.setup();
    const { repo, suborderId } = submittedSeed();
    renderAt(`/supplier/orders/${suborderId}`, ALPHA_ORDER, repo);

    await user.click(
      await screen.findByRole("button", { name: "Подтвердить без изменений" }),
    );

    expect(await screen.findByText("Заявка подтверждена без изменений.")).toBeVisible();
    expect(screen.getAllByText("Подтверждено").length).toBeGreaterThan(0);
    expect(repo.getState().suborders[0]!.status).toBe("confirmed");
    expect(repo.getState().decisions).toHaveLength(0);
  });

  it("keeps the product name on the confirmed packing list, not the pack label", async () => {
    const { repo, suborderId } = submittedSeed();
    const alpha = memberships.find((m) => m.id === ALPHA_ORDER)!;
    repo.confirmSuborderNoChange(
      { membership: alpha, nowIso: DEMO_NOW },
      suborderId,
      repo.getState().suborders[0]!.version,
    );

    const confirmed = repo.getState().suborders[0]!.confirmedLines!;
    expect(confirmed.length).toBeGreaterThan(0);
    for (const line of confirmed) {
      const offer = repo.getState().offers.find((o) => o.id === line.offerId)!;
      const product = repo.getState().products.find((p) => p.id === offer.productId)!;
      expect(line.title).toBe(product.name);
      expect(line.title).not.toBe(line.sellUnitLabel);
    }

    renderAt(`/supplier/orders/${suborderId}`, ALPHA_ORDER, repo);
    const table = await screen.findByRole("region", { name: "Строки заявки" });
    expect(within(table).getByText(confirmed[0]!.title)).toBeVisible();
  });

  it("shows the proposed values while a revision waits for the buyer", async () => {
    const { repo, suborderId } = submittedSeed();
    const alpha = memberships.find((m) => m.id === ALPHA_ORDER)!;
    const suborder = repo.getState().suborders[0]!;
    const revision = repo
      .getState()
      .revisions.find((r) => r.id === suborder.currentRevisionId)!;
    const line = revision.lines[0]!;
    const beforeAmount = line.priceBefore!.amount;
    const proposedAmount = beforeAmount + 300;
    repo.proposeChange(
      { membership: alpha, nowIso: DEMO_NOW },
      suborderId,
      [
        {
          offerId: line.offerId,
          changeKind: "price_changed",
          quantityBefore: line.quantityBefore,
          quantityAfter: line.quantityBefore,
          priceBefore: line.priceBefore,
          priceAfter: money(proposedAmount),
          sellUnitLabelBefore: line.sellUnitLabelBefore,
          sellUnitLabelAfter: line.sellUnitLabelBefore,
          substitutedFromOfferId: null,
          substitutedToOfferId: null,
          reasonDemo: "Проверка предложенной цены",
        },
      ],
      null,
      suborder.version,
    );
    renderAt(`/supplier/orders/${suborderId}`, ALPHA_ORDER, repo);

    expect(
      await screen.findByText(/Отправленная редакция ждёт решения покупателя/),
    ).toBeVisible();
    const table = screen.getByRole("region", { name: "Строки заявки" });
    expect(within(table).getByText(String(proposedAmount))).toBeVisible();
    expect(
      within(table).getByText(
        `Предложено: цена ${proposedAmount} ₸ · ждёт решения покупателя`,
      ),
    ).toBeVisible();
    expect(within(table).getByText(`было ${beforeAmount} ₸`)).toBeVisible();
  });

  it("does not let a catalog-only role answer the request", async () => {
    const { repo, suborderId } = submittedSeed();
    renderAt(`/supplier/orders/${suborderId}`, ALPHA_CATALOG, repo);

    expect(
      await screen.findByText(/не может отвечать на подзаказы \(только просмотр\)/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Подтвердить без изменений" }),
    ).not.toBeInTheDocument();
  });
});

describe("SupplierFulfillment — assembly only after confirmation", () => {
  it("holds assembly back while the buyer has not confirmed the terms", async () => {
    const { repo, suborderId } = submittedSeed();
    renderAt(`/supplier/orders/${suborderId}/fulfillment`, ALPHA_ORDER, repo);

    expect(
      await screen.findByText(/Сборка недоступна: условия ещё не подтверждены/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Начать сборку" }),
    ).not.toBeInTheDocument();
  });

  it("routes a confirmed branch to assembly from the orders list", async () => {
    const { repo, suborderId } = submittedSeed();
    const alpha = memberships.find((m) => m.id === ALPHA_ORDER)!;
    repo.confirmSuborderNoChange(
      { membership: alpha, nowIso: DEMO_NOW },
      suborderId,
      repo.getState().suborders[0]!.version,
    );
    renderAt("/supplier/orders", ALPHA_ORDER, repo);

    const table = await screen.findByRole("region", { name: "Заявки поставщика" });
    expect(within(table).getByRole("link", { name: "Сборка" })).toHaveAttribute(
      "href",
      `/supplier/orders/${suborderId}/fulfillment`,
    );
  });

  it("starts packing only for a confirmed branch and never claims delivery", async () => {
    const user = userEvent.setup();
    const { repo, suborderId } = submittedSeed();
    const alpha = memberships.find((m) => m.id === ALPHA_ORDER)!;
    const version = repo.getState().suborders[0]!.version;
    repo.confirmSuborderNoChange(
      { membership: alpha, nowIso: DEMO_NOW },
      suborderId,
      version,
    );
    renderAt(`/supplier/orders/${suborderId}/fulfillment`, ALPHA_ORDER, repo);

    await user.click(await screen.findByRole("button", { name: "Начать сборку" }));

    expect(
      await screen.findByText("Сборка начата. Это не передача и не доставка."),
    ).toBeVisible();
    expect(
      screen.getByText(/«Готово к передаче» ≠ «отгружено» ≠ «получено»/),
    ).toBeVisible();
  });
});

describe("SupplierCatalog and offer edit — separate states and role gates", () => {
  it("lists only own offers and links to the own edit surface", async () => {
    renderAt("/supplier/catalog", ALPHA_CATALOG);

    const table = await screen.findByRole("region", { name: "Каталог поставщика" });
    expect(within(table).getAllByRole("link", { name: "Изменить" })[0]).toHaveAttribute(
      "href",
      `/supplier/catalog/${ALPHA_OFFER_ID}`,
    );
    expect(within(table).getAllByText("Черновик (демо)").length).toBeGreaterThan(0);
    expect(within(table).queryByText(/Бета/)).not.toBeInTheDocument();
  });

  it("marks a stale availability observation instead of calling it current", async () => {
    renderAt("/supplier/catalog", ALPHA_CATALOG);

    const table = await screen.findByRole("region", { name: "Каталог поставщика" });
    // The seeded sugar row is 72 hours old: it must not read as current stock.
    expect(
      within(table).getAllByText("Требует проверки: было «В наличии»").length,
    ).toBeGreaterThan(0);
    expect(
      within(table).getAllByText(/устарело — нужно подтвердить/).length,
    ).toBeGreaterThan(0);
  });

  it("shows the catalog-only role a read-only list", async () => {
    renderAt("/supplier/catalog", ALPHA_ORDER);

    const table = await screen.findByRole("region", { name: "Каталог поставщика" });
    expect(within(table).getAllByText("Только просмотр").length).toBeGreaterThan(0);
    expect(
      within(table).queryByRole("link", { name: "Изменить" }),
    ).not.toBeInTheDocument();
  });

  it("renders a foreign offer id as safe not-found", async () => {
    renderAt(`/supplier/catalog/${ALPHA_OFFER_ID}`, BETA_OWNER);

    await expectSafeNotFound();
    expect(screen.queryByText(ALPHA_OFFER_ID)).not.toBeInTheDocument();
  });

  it("keeps publication read-only and rejects a non-positive price", async () => {
    const user = userEvent.setup();
    renderAt(`/supplier/catalog/${ALPHA_OFFER_ID}`, ALPHA_CATALOG);

    expect(
      await screen.findByText(
        /Публикация и отправка на проверку в локальном демо не подключены/,
      ),
    ).toBeVisible();
    const price = screen.getByLabelText("Цена за упаковку, ₸");
    await user.clear(price);
    await user.type(price, "0");
    await user.click(screen.getByRole("button", { name: "Сохранить цену" }));
    expect(
      screen.getByText("Цена должна быть целым положительным числом тенге."),
    ).toBeVisible();
  });
});

describe("SupplierImport, conditions and profile — honest states", () => {
  it("gates CSV import to the catalog-editing roles", async () => {
    renderAt("/supplier/import", ALPHA_ORDER);

    expect(
      await screen.findByText(
        /Импорт доступен только демо-роли с правом редактирования каталога/,
      ),
    ).toBeVisible();
    expect(screen.queryByLabelText(/CSV \(шаблон/)).not.toBeInTheDocument();
  });

  it("keeps the import preview and atomic apply on the catalog role", async () => {
    renderAt("/supplier/import", ALPHA_CATALOG);

    expect(await screen.findByLabelText(/CSV \(шаблон/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Предпросмотр и проверка" })).toBeVisible();
    // Nothing is applied before a preview exists.
    expect(
      screen.getByRole("button", { name: /Импорт CSV \(локально\): применить/ }),
    ).toBeDisabled();
  });

  it("retries one preview idempotently and applies a changed preview separately", async () => {
    const user = userEvent.setup();
    const repo = createRepository();
    renderAt("/supplier/import", ALPHA_CATALOG, repo);

    await user.click(
      await screen.findByRole("button", { name: "Предпросмотр и проверка" }),
    );
    await user.click(
      screen.getByRole("button", { name: /Импорт CSV \(локально\): применить/ }),
    );
    // A second click on the same preview is the same idempotent operation.
    await user.click(
      screen.getByRole("button", { name: /Импорт CSV \(локально\): применить/ }),
    );
    expect(repo.getState().importJobs).toHaveLength(1);
    expect(
      repo
        .getState()
        .offers.some(
          (offer) =>
            offer.supplierSku === "DEMO-SKU-1" &&
            offer.pricePerSellUnit.value?.amount === 3200,
        ),
    ).toBe(true);

    // A new preview may apply a changed file under its own key.
    fireEvent.change(screen.getByLabelText(/CSV \(шаблон/), {
      target: { value: CSV_TEMPLATE.replace(",3200,", ",3300,") },
    });
    await user.click(screen.getByRole("button", { name: "Предпросмотр и проверка" }));
    await user.click(
      screen.getByRole("button", { name: /Импорт CSV \(локально\): применить/ }),
    );
    expect(repo.getState().importJobs).toHaveLength(2);
    expect(
      repo
        .getState()
        .offers.some(
          (offer) =>
            offer.supplierSku === "DEMO-SKU-1" &&
            offer.pricePerSellUnit.value?.amount === 3300,
        ),
    ).toBe(true);
  });

  it("does not replay an earlier import after leaving and returning", async () => {
    const user = userEvent.setup();
    const repo = createRepository();
    renderAt("/supplier/import", ALPHA_CATALOG, repo);

    await user.click(
      await screen.findByRole("button", { name: "Предпросмотр и проверка" }),
    );
    await user.click(
      screen.getByRole("button", { name: /Импорт CSV \(локально\): применить/ }),
    );
    expect(repo.getState().importJobs).toHaveLength(1);

    // Leaving the screen unmounts it; the demo clock stays frozen, so the new
    // preview must still get its own key instead of replaying the first job.
    cleanup();
    renderAt("/supplier/import", ALPHA_CATALOG, repo);
    await screen.findByLabelText(/CSV \(шаблон/);
    fireEvent.change(screen.getByLabelText(/CSV \(шаблон/), {
      target: { value: CSV_TEMPLATE.replace(",3200,", ",3300,") },
    });
    await user.click(screen.getByRole("button", { name: "Предпросмотр и проверка" }));
    await user.click(
      screen.getByRole("button", { name: /Импорт CSV \(локально\): применить/ }),
    );

    expect(repo.getState().importJobs).toHaveLength(2);
    expect(
      repo
        .getState()
        .offers.some(
          (offer) =>
            offer.supplierSku === "DEMO-SKU-1" &&
            offer.pricePerSellUnit.value?.amount === 3300,
        ),
    ).toBe(true);
  });

  it("renders CSV validation and change text in Kazakh when the locale is kk", async () => {
    localStorage.setItem("horeca.locale", "kk");
    try {
      const user = userEvent.setup();
      renderAt("/supplier/import", ALPHA_CATALOG);

      const csv = await screen.findByLabelText(/CSV \(/);
      fireEvent.change(csv, { target: { value: CSV_TEMPLATE.replace(",3200,", ",0,") } });
      await user.click(
        screen.getByRole("button", { name: "Алдын ала қарау және тексеру" }),
      );

      // The blocking price error must be Kazakh, not the domain's Russian text.
      expect(
        await screen.findByText("price_per_sell_unit: бүтін оң сан (теңге) болуы керек"),
      ).toBeVisible();
      expect(screen.getByText("Қате")).toBeVisible();
    } finally {
      localStorage.removeItem("horeca.locale");
    }
  });

  it("previews literal $& and placeholder-like titles exactly as they are written", async () => {
    const user = userEvent.setup();
    const repo = createRepository();
    renderAt("/supplier/import", ALPHA_CATALOG, repo);

    const header = IMPORT_COLUMNS.join(",");
    const literalCsv = [
      header,
      "LITERAL-1,Salt $& Pepper,Бакалея,мешок 5 кг,1,5,kg,3200,2,2,in_stock",
      "LITERAL-2,Pack {price},Бакалея,мешок 5 кг,1,5,kg,3200,2,2,in_stock",
    ].join("\n");

    const csvInput = await screen.findByLabelText(/CSV \(шаблон/);
    fireEvent.change(csvInput, { target: { value: literalCsv } });
    await user.click(screen.getByRole("button", { name: "Предпросмотр и проверка" }));

    // A title is plain text from the file: `$&` must not become the matched
    // token and `{price}` in a title must not be treated as a placeholder.
    expect(
      await screen.findByText(/новая позиция: Salt \$& Pepper, цена 3200/),
    ).toBeVisible();
    expect(screen.getByText(/новая позиция: Pack \{price\}, цена 3200/)).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: /Импорт CSV \(локально\): применить/ }),
    );
    const applied = repo
      .getState()
      .offers.filter((offer) => offer.supplierSku.startsWith("LITERAL-"))
      .map((offer) => offer.title)
      .sort();
    // The preview text and the applied titles agree for both rows.
    expect(applied).toEqual(["Pack {price}", "Salt $& Pepper"]);

    // A title change is rendered the same literal way for from/to text.
    const retitledCsv = [
      header,
      "LITERAL-1,New $& Pack {to},Бакалея,мешок 5 кг,1,5,kg,3200,2,2,in_stock",
      "LITERAL-2,Pack {price},Бакалея,мешок 5 кг,1,5,kg,3200,2,2,in_stock",
    ].join("\n");
    fireEvent.change(screen.getByLabelText(/CSV \(шаблон/), {
      target: { value: retitledCsv },
    });
    await user.click(screen.getByRole("button", { name: "Предпросмотр и проверка" }));
    expect(
      await screen.findByText(/название: «Salt \$& Pepper» → «New \$& Pack \{to\}»/),
    ).toBeVisible();
  });

  it("keeps minimum, free-delivery threshold and fee as distinct values", async () => {
    renderAt("/supplier/conditions", ALPHA_CATALOG);

    expect(await screen.findByRole("heading", { name: "Условия и зоны" })).toBeVisible();
    expect(screen.getByText("Порог и минимум — разные вещи")).toBeVisible();
    expect(
      screen.getByText(/В локальном демо условия поставщика не редактируются/),
    ).toBeVisible();
    // Distinct fields keep distinct values: minimum, free-delivery threshold, fee.
    expect(screen.getByDisplayValue("15000")).toBeVisible();
    expect(screen.getByDisplayValue("50000 ₸")).toBeVisible();
    expect(screen.getByDisplayValue("2500 ₸")).toBeVisible();
  });

  it("never shows a verified badge for the draft supplier profile", async () => {
    renderAt("/supplier/profile", ALPHA_CATALOG);

    expect(
      await screen.findByRole("heading", { name: "Профиль поставщика" }),
    ).toBeVisible();
    expect(screen.getByText("Не проверен · черновик")).toBeVisible();
    expect(screen.queryByText(/^Проверен$/)).not.toBeInTheDocument();
    expect(screen.getByText(/Проверка профиля не подтверждает качество/)).toBeVisible();
  });
});

describe("SupplierOrders — filters stay within the acting branch", () => {
  it("shows Alpha's branch only and filters by negotiation state", async () => {
    const user = userEvent.setup();
    const { repo, suborderId } = submittedSeed();
    renderAt("/supplier/orders", ALPHA_ORDER, repo);

    const table = await screen.findByRole("region", { name: "Заявки поставщика" });
    expect(within(table).getByText(suborderId)).toBeVisible();
    expect(within(table).queryByText(/Бета/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /На согласовании/ }));
    expect(screen.getByText("В этом фильтре заявок нет.")).toBeVisible();
  });
});

describe("SupplierMobileNav — accessible «Ещё» sheet", () => {
  it("lists the remaining supplier sections in a modal sheet", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AppProvider>
          <SupplierMobileNav />
        </AppProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Ещё" }));
    const sheet = screen.getByRole("dialog", { name: "Разделы поставщика" });
    expect(within(sheet).getByRole("link", { name: "Импорт" })).toHaveAttribute(
      "href",
      "/supplier/import",
    );
    expect(within(sheet).getByRole("link", { name: "Условия и зоны" })).toHaveAttribute(
      "href",
      "/supplier/conditions",
    );
    expect(within(sheet).getByRole("link", { name: "Профиль" })).toHaveAttribute(
      "href",
      "/supplier/profile",
    );
  });
});
