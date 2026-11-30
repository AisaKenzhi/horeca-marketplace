// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { AppProvider } from "@/app/store";
import { suppliers } from "@/data/seed";
import type { SupplierProfile } from "@/domain/entities";
import { money } from "@/domain/money";
import {
  DeliveryDisclosure,
  type DeliveryDisclosureProps,
} from "./DeliveryDisclosure";

const baseSupplier: SupplierProfile = suppliers[0]!;

function supplierWith(overrides: Partial<SupplierProfile>): SupplierProfile {
  return { ...baseSupplier, ...overrides };
}

function renderDisclosure(props: DeliveryDisclosureProps): void {
  render(
    <AppProvider>
      <DeliveryDisclosure {...props} />
    </AppProvider>,
  );
}

afterEach(() => cleanup());

describe("DeliveryDisclosure — FUL-01 local slice", () => {
  it("shows a known zone and fee as a supplier declaration, not a confirmed delivery", () => {
    const supplier = supplierWith({
      deliveryZones: ["almaty-center"],
      deliveryFee: money(2_500),
    });

    renderDisclosure({ supplier, selectedZone: "almaty-center", context: "basket" });

    expect(screen.getByText("almaty-center")).toBeInTheDocument();
    expect(screen.getByText(/2.?500/)).toBeInTheDocument();
    expect(screen.getByText(/совпадает с заявленной зоной/)).toBeInTheDocument();
    expect(screen.getByText(/не подтверждение доставки/)).toBeInTheDocument();
    expect(screen.queryByText(/подтверждено/)).not.toBeInTheDocument();
  });

  it("names an unknown zone and cost explicitly when the supplier declared none", () => {
    const supplier = supplierWith({
      deliveryZones: [],
      deliveryFee: null,
      freeDeliveryThreshold: null,
    });

    renderDisclosure({ supplier, selectedZone: "almaty-center", context: "review" });

    expect(
      screen.getByText(/не указана поставщиком — доставка не обещана/),
    ).toBeInTheDocument();
    expect(screen.getByText(/не указана — итог без доставки/)).toBeInTheDocument();
    expect(
      screen.getByText(/поставщик не указал зоны — покрытие не подтверждено/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/совпадает с заявленной зоной/)).not.toBeInTheDocument();
  });

  it("keeps an empty declaration empty: no coverage promise and no free delivery", () => {
    const supplier = supplierWith({
      deliveryZones: [],
      deliveryFee: null,
      freeDeliveryThreshold: null,
      deliveryDaysDemo: [],
      deliveryWindowsDemo: [],
    });

    renderDisclosure({ supplier, context: "catalog" });

    expect(screen.getByText(/не указана поставщиком/)).toBeInTheDocument();
    expect(screen.getByText(/не указана — итог без доставки/)).toBeInTheDocument();
    expect(
      screen.getByText(/покрытие и стоимость для вашей точки неизвестны/),
    ).toBeInTheDocument();
    expect(screen.queryByText("бесплатно")).not.toBeInTheDocument();
    expect(screen.queryByText(/подтверждено/)).not.toBeInTheDocument();
  });

  it("reports a declared zone that does not cover the selected location", () => {
    const supplier = supplierWith({ deliveryZones: ["almaty-center"] });

    renderDisclosure({ supplier, selectedZone: "almaty-north", context: "basket" });

    expect(screen.getByText(/не входит в заявленные зоны/)).toBeInTheDocument();
    expect(screen.getByText(/не покрывает точку/)).toBeInTheDocument();
  });

  it("shows supplier-profile zones only as a declaration, without a coverage row", () => {
    const supplier = supplierWith({ deliveryZones: ["almaty-center"] });

    renderDisclosure({ supplier, context: "profile" });

    expect(screen.getByText("almaty-center")).toBeInTheDocument();
    expect(
      screen.getByText(/не подтверждение покрытия, тарифа или исполнения/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Покрытие выбранной точки/)).not.toBeInTheDocument();
  });
});
