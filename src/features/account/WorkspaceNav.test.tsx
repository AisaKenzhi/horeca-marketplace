// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { WorkspaceNav } from "./WorkspaceNav";

afterEach(() => {
  cleanup();
});

describe("workspace section navigation", () => {
  it("gives buyers only their own sections", () => {
    render(<WorkspaceNav organizationType="buyer" role="owner" />);

    const nav = screen.getByRole("navigation", { name: "Разделы покупателя" });
    expect(within(nav).getByRole("link", { name: /Точки покупателя/ })).toHaveAttribute(
      "href",
      "#workspace-locations",
    );
    expect(within(nav).queryByText(/Профиль поставщика/)).not.toBeInTheDocument();
    expect(within(nav).queryByText(/Входящие подзаказы/)).not.toBeInTheDocument();
  });

  it("gives suppliers only their own sections", () => {
    render(<WorkspaceNav organizationType="supplier" role="catalog_operator" />);

    const nav = screen.getByRole("navigation", { name: "Разделы поставщика" });
    expect(within(nav).getByRole("link", { name: /Входящие подзаказы/ })).toHaveAttribute(
      "href",
      "#workspace-inbox",
    );
    expect(within(nav).queryByText(/Точки покупателя/)).not.toBeInTheDocument();
    expect(within(nav).queryByText(/Списки и черновые корзины/)).not.toBeInTheDocument();
  });

  it("offers the account privacy section to both roles", () => {
    const { unmount } = render(<WorkspaceNav organizationType="buyer" role="owner" />);
    const buyerNav = screen.getByRole("navigation", { name: "Разделы покупателя" });
    expect(
      within(buyerNav).getByRole("link", { name: /Данные и конфиденциальность/ }),
    ).toHaveAttribute("href", "#workspace-privacy");
    unmount();

    render(<WorkspaceNav organizationType="supplier" role="viewer" />);
    const supplierNav = screen.getByRole("navigation", { name: "Разделы поставщика" });
    expect(
      within(supplierNav).getByRole("link", { name: /Данные и конфиденциальность/ }),
    ).toHaveAttribute("href", "#workspace-privacy");
  });

  it("marks the active section and moves the marker on click", async () => {
    const user = userEvent.setup();
    render(<WorkspaceNav organizationType="buyer" role="owner" />);

    const nav = screen.getByRole("navigation", { name: "Разделы покупателя" });
    const first = within(nav).getAllByRole("link")[0]!;
    expect(first).toHaveAttribute("aria-current", "location");

    await user.click(within(nav).getByRole("link", { name: /Текущие условия/ }));
    expect(first).not.toHaveAttribute("aria-current");
    expect(within(nav).getByRole("link", { name: /Текущие условия/ })).toHaveAttribute(
      "aria-current",
      "location",
    );
  });

  it("opens and closes the mobile menu", async () => {
    const user = userEvent.setup();
    render(<WorkspaceNav organizationType="buyer" role="owner" />);

    const toggle = screen.getByRole("button", { name: "Разделы" });
    const nav = screen.getByRole("navigation", { name: "Разделы покупателя" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(nav).not.toHaveClass("nav-open");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(nav).toHaveClass("nav-open");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("states read-only mode for a viewer and editable mode for an owner", () => {
    const { unmount } = render(<WorkspaceNav organizationType="buyer" role="viewer" />);
    expect(screen.getByText("Только чтение")).toBeInTheDocument();
    expect(screen.getByText(/кнопки изменений скрыты/)).toBeInTheDocument();
    unmount();

    render(<WorkspaceNav organizationType="buyer" role="owner" />);
    expect(screen.queryByText("Только чтение")).not.toBeInTheDocument();
    expect(screen.getByText("Владелец")).toBeInTheDocument();
  });

  it("marks shared sections as view-only even for an owner", () => {
    const { unmount } = render(<WorkspaceNav organizationType="buyer" role="owner" />);
    expect(
      screen.getByRole("link", { name: /Каталог покупателя · просмотр/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Граница среза · просмотр/ }),
    ).toBeInTheDocument();
    unmount();

    render(<WorkspaceNav organizationType="supplier" role="owner" />);
    expect(
      screen.getByRole("link", { name: /Каталог покупателя · просмотр/ }),
    ).toBeInTheDocument();
  });
});
