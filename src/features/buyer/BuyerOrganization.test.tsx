// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "@/app/store";
import { buildInitialState, Repository } from "@/data/repository";
import {
  asBuyerListId,
  asBuyerLocationId,
  asIso,
  asMembershipId,
  asNotificationId,
  asOfferId,
  asOrgId,
  asUserId,
} from "@/domain/ids";
import type {
  BuyerList,
  BuyerLocation,
  Membership,
  NotificationEvent,
} from "@/domain/entities";
import {
  buyerOwner,
  buyerViewer,
  demoLocation,
  demoOrg,
  demoSuppliers,
  makeBasket,
  NOW,
  offerAlphaFlour,
  offerBetaOil,
} from "../../../tests/fixtures";
import { BuyerLists } from "./BuyerLists";
import { BuyerSettings } from "./BuyerSettings";
import { BuyerTeam } from "./BuyerTeam";
import { NotificationsPage } from "./NotificationsPage";

const secondLocation: BuyerLocation = {
  id: asBuyerLocationId("loc-demo-2"),
  orgId: demoOrg.id,
  name: "Демо-точка на Саина",
  addressDemo: "Демо-адрес, ул. Примерная 2",
  deliveryZone: "almaty-north",
};

const foreignLocation: BuyerLocation = {
  id: asBuyerLocationId("loc-hotel-1"),
  orgId: asOrgId("org-demo-hotel"),
  name: "Демо-кухня отеля",
  addressDemo: "Демо-адрес, пр. Примерный 3",
  deliveryZone: "almaty-center",
};

const weeklyList: BuyerList = {
  id: asBuyerListId("list-weekly"),
  orgId: demoOrg.id,
  name: "Демо-закупка на неделю",
  offerIds: [offerAlphaFlour.id, offerBetaOil.id],
};

const notification: NotificationEvent = {
  id: asNotificationId("notif-test-1"),
  channel: "inbox",
  audienceUserId: buyerOwner.userId,
  titleDemo: "Требуется решение",
  bodyDemo: "Локальное событие демо. Внешние каналы не подключены.",
  createdAt: asIso(NOW),
  read: false,
  dedupKey: "notif-test-dedup-1",
};

const hotelOwner: Membership = {
  id: asMembershipId("mem-hotel-owner"),
  userId: asUserId("user-hotel-owner"),
  orgId: asOrgId("org-demo-hotel"),
  supplierId: null,
  side: "buyer",
  role: "owner",
  displayName: "Отель «Степь» — владелец (демо)",
  isDemo: true,
};

function makeRepo(
  options: {
    readonly memberships?: readonly Membership[];
    readonly buyerLocations?: readonly BuyerLocation[];
    readonly buyerLists?: readonly BuyerList[];
    readonly notifications?: readonly NotificationEvent[];
  } = {},
): Repository {
  return new Repository(
    buildInitialState({
      organizations: [demoOrg],
      buyerLocations: options.buyerLocations ?? [demoLocation, secondLocation],
      memberships: options.memberships ?? [buyerOwner, buyerViewer],
      suppliers: demoSuppliers,
      products: [],
      offers: [offerAlphaFlour, offerBetaOil],
      buyerLists: options.buyerLists ?? [],
      baskets: [makeBasket([])],
      notifications: options.notifications ?? [],
    }),
  );
}

function renderPage(path: string, element: ReactNode, repo: Repository): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider repository={repo}>{element}</AppProvider>
    </MemoryRouter>,
  );
}

afterEach(() => cleanup());

describe("BuyerLists — add with a fresh price/stock check", () => {
  it("adds each list position at the smallest valid current quantity", async () => {
    const user = userEvent.setup();
    const repo = makeRepo({ buyerLists: [weeklyList] });
    renderPage("/lists", <BuyerLists />, repo);

    await user.click(screen.getByRole("button", { name: "Добавить с перепроверкой" }));

    const lines = repo.getState().baskets[0]?.lines ?? [];
    expect(lines.find((line) => line.offerId === offerAlphaFlour.id)?.quantity).toBe(2);
    expect(lines.find((line) => line.offerId === offerBetaOil.id)?.quantity).toBe(6);
    // The list shows its composition, so a read-only buyer can inspect it
    // without adding anything to the basket.
    expect(screen.getByText(offerAlphaFlour.title)).toBeVisible();
    expect(screen.getByText(offerBetaOil.title)).toBeVisible();
    // A list is never a frozen price: the card states that explicitly.
    expect(screen.getByText(/Список не фиксирует цену и остаток/)).toBeVisible();
  });

  it("reports an unavailable position instead of silently dropping it", async () => {
    const user = userEvent.setup();
    const staleList: BuyerList = {
      ...weeklyList,
      offerIds: [offerAlphaFlour.id, offerBetaOil.id, asOfferId("off-missing")],
    };
    const repo = makeRepo({ buyerLists: [staleList] });
    renderPage("/lists", <BuyerLists />, repo);

    await user.click(screen.getByRole("button", { name: "Добавить с перепроверкой" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/Не добавлено/);
    expect(screen.getByRole("alert")).toHaveTextContent(/позиция off-missing/);
  });
});

describe("BuyerSettings — explicit tenant-scoped location selection", () => {
  it("shows only the acting org's locations and selects one explicitly", async () => {
    const user = userEvent.setup();
    const repo = makeRepo({
      buyerLocations: [demoLocation, secondLocation, foreignLocation],
    });
    renderPage("/settings", <BuyerSettings />, repo);

    expect(
      screen.getByRole("heading", { name: "Организация и точки", level: 1 }),
    ).toBeVisible();
    expect(screen.getByText(secondLocation.name)).toBeVisible();
    expect(screen.queryByText(foreignLocation.name)).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: `Выбрать точку: ${secondLocation.name}` }),
    );

    expect(repo.getState().baskets[0]?.locationId).toBe(secondLocation.id);
    expect(
      screen.getByText(/Точка выбрана. Откройте корзину, чтобы увидеть покрытие/),
    ).toBeVisible();
  });

  it("gives a viewer a disabled control instead of a silent write", () => {
    const viewerOnly = { ...buyerViewer, id: buyerOwner.id };
    const repo = makeRepo({ memberships: [viewerOnly] });
    renderPage("/settings", <BuyerSettings />, repo);

    expect(
      screen.getByRole("button", { name: `Выбрать точку: ${secondLocation.name}` }),
    ).toBeDisabled();
    expect(screen.getByText(/не может менять точку доставки/)).toBeVisible();
  });
});

describe("BuyerTeam — own roster, last owner and unavailable invites", () => {
  it("lists only the acting org and protects the last owner", () => {
    const repo = makeRepo({
      memberships: [buyerOwner, buyerViewer, hotelOwner],
    });
    renderPage("/team", <BuyerTeam />, repo);

    const table = screen.getByRole("table", { name: "Участники организации" });
    expect(within(table).getByText("Владелец (демо)")).toBeVisible();
    expect(within(table).getByText("Наблюдатель (демо)")).toBeVisible();
    expect(
      within(table).queryByText("Отель «Степь» — владелец (демо)"),
    ).not.toBeInTheDocument();
    expect(within(table).getByText("Последний владелец защищён")).toBeVisible();
    // Role changes and real invitations are not implemented locally.
    expect(screen.getByRole("button", { name: "Пригласить участника" })).toBeDisabled();
  });
});

describe("NotificationsPage — local read state only", () => {
  it("marks one notification read without pretending it is a business decision", async () => {
    const user = userEvent.setup();
    const repo = makeRepo({ notifications: [notification] });
    renderPage("/notifications", <NotificationsPage />, repo);

    expect(screen.getByText(notification.titleDemo)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Прочитано" }));

    expect(repo.getState().notifications[0]?.read).toBe(true);
    expect(screen.queryByRole("button", { name: "Прочитано" })).not.toBeInTheDocument();
    expect(screen.getByText(/не является решением по закупке/)).toBeVisible();
  });
});
