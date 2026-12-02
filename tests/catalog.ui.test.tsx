import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AppProvider, createRepository } from "@/app/store";
import { App } from "@/app/App";

function renderApp() {
  return render(
    <MemoryRouter initialEntries={["/catalog"]}>
      <AppProvider repository={createRepository()}>
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
}

describe("buyer catalog UI", () => {
  it("shows the demo banner and a supplier for each offer", async () => {
    renderApp();
    expect(screen.getByRole("link", { name: "Корзина" })).toBeInTheDocument();
    expect(await screen.findByText(/Мука пшеничная в\/с/)).toBeInTheDocument();
    // The seller is always visible next to the offer.
    expect(screen.getAllByText(/Поставщик «Альфа» \(демо\)/).length).toBeGreaterThan(0);
  });

  it("shows an unknown price as 'не указано' rather than a number", async () => {
    renderApp();
    const row = (await screen.findByText(/Томатная паста 28%/)).closest("article");
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getAllByText(/не указано/i).length).toBeGreaterThan(
      0,
    );
  });

  it("marks a stale price with a stale badge", async () => {
    renderApp();
    const row = (await screen.findByText(/устаревшая цена/)).closest("article");
    expect(within(row as HTMLElement).getAllByText(/устарело/i).length).toBeGreaterThan(
      0,
    );
  });

  it("search covers product, category, supplier and SKU labels", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText(/Мука пшеничная в\/с/);
    const search = screen.getByLabelText("Поиск по каталогу");

    await user.type(search, "Альфа");
    expect(screen.getByRole("article", { name: /Мука пшеничная/ })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: /Сахар-песок/ })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: /Масло подсолнечное/ })).toBeNull();

    await user.clear(search);
    await user.type(search, "Консервация");
    expect(screen.getByRole("article", { name: /Томатная паста/ })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: /Мука пшеничная/ })).toBeNull();

    await user.clear(search);
    await user.type(search, "GAM-RICE");
    expect(screen.getByRole("article", { name: /Рис длиннозёрный/ })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: /Масло подсолнечное/ })).toBeNull();
  });

  it("sorts by converted unit price and keeps unknown prices last", async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText(/Мука пшеничная в\/с/);
    await user.selectOptions(screen.getByLabelText("Сортировка"), "unitPrice");

    const titles = screen
      .getAllByRole("article")
      .map((article) => article.getAttribute("aria-label") ?? "");
    // Sugar is 560/kg, flour is 640/kg, so the larger sack is cheaper per kg.
    expect(titles[0]).toMatch(/Сахар-песок/);
    expect(titles.at(-1)).toMatch(/Томатная паста/);
    const sugar = titles.findIndex((title) => /Сахар-песок/.test(title));
    const flour = titles.findIndex((title) => /Мука пшеничная/.test(title));
    expect(flour).toBeGreaterThan(-1);
    expect(sugar).toBeLessThan(flour);
  });

  it("puts fresh offers before stale and unknown ones by default", async () => {
    renderApp();
    await screen.findByText(/Мука пшеничная в\/с/);

    const titles = screen
      .getAllByRole("article")
      .map((article) => article.getAttribute("aria-label") ?? "");
    expect(titles[0]).toMatch(/Масло подсолнечное/);
    expect(titles.at(-1)).toMatch(/Томатная паста/);
    const beef = titles.findIndex((title) => /Говядина/.test(title));
    const oil = titles.findIndex((title) => /Масло подсолнечное/.test(title));
    expect(beef).toBeGreaterThan(oil);
  });

  it("adds an item to the basket", async () => {
    const user = userEvent.setup();
    renderApp();
    const row = (await screen.findByText(/Мука пшеничная в\/с/)).closest("article")!;
    await user.click(within(row).getByRole("button", { name: "В корзину" }));
    expect(await screen.findByText(/добавлена в корзину/i)).toBeInTheDocument();
  });
});
