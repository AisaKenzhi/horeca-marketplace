import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  Button,
  ButtonLink,
  EmptyState,
  Field,
  FreshnessBadge,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/primitives";
import { ProductArt, type PackKind } from "@/components/ProductArt";
import { Icon } from "@/components/icons";
import { availabilityLabel, describePackaging, relativeAge } from "@/components/format";
import {
  AVAILABILITY_IS_OBSERVATION_NOTICE,
  evaluateFreshness,
} from "@/domain/freshness";
import { unitPrice } from "@/domain/packaging";
import { formatMoney } from "@/domain/money";
import type { SupplierOffer, SupplierProfile } from "@/domain/entities";
import { DeliveryDisclosure } from "@/features/delivery/DeliveryDisclosure";

const CATEGORY_ART: readonly { readonly match: RegExp; readonly kind: PackKind }[] = [
  { match: /бак|рис|мук|сахар|соль|круп/i, kind: "rice" },
  { match: /кофе|напит|чай|вода|сок/i, kind: "coffee" },
  { match: /масл|соус|уксус/i, kind: "oil" },
  { match: /зал|салфет|посуд|убор/i, kind: "napkins" },
  { match: /мяс|птиц|рыб/i, kind: "meat" },
];

function packKind(category: string | undefined): PackKind {
  if (!category) return "generic";
  return CATEGORY_ART.find((entry) => entry.match.test(category))?.kind ?? "generic";
}

interface CatalogCardProps {
  offer: SupplierOffer;
  supplier: SupplierProfile | undefined;
  category: string | undefined;
  nowIso: string;
  onAdd: (offerId: string, quantity: number) => void;
}

function CatalogCard({
  offer,
  supplier,
  category,
  nowIso,
  onAdd,
}: CatalogCardProps): ReactNode {
  const { messages, config } = useApp();
  const [quantity, setQuantity] = useState<number>(offer.packaging.moq);
  const [error, setError] = useState<string | null>(null);

  const priceFreshness = evaluateFreshness(
    offer.pricePerSellUnit,
    nowIso,
    config.freshness,
  );
  const availFreshness = evaluateFreshness(offer.availability, nowIso, config.freshness);
  const priceKnown = offer.pricePerSellUnit.value !== null;
  const up = offer.pricePerSellUnit.value
    ? unitPrice(offer.pricePerSellUnit.value.amount, offer.packaging.sellUnit)
    : null;

  function handleAdd(): void {
    try {
      onAdd(offer.id, quantity);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : messages.common.error);
    }
  }

  return (
    <article className="catalog-row product-card" aria-label={offer.title}>
      <div className="product-art">
        <ProductArt kind={packKind(category)} />
        <span className="badge pack-badge">{describePackaging(offer)}</span>
      </div>

      <div className="product-body">
        <h3 className="offer-title">
          <Link to={`/catalog/${offer.id as string}`}>{offer.title}</Link>
        </h3>
        <p className="offer-seller">
          {supplier?.displayName ?? "—"} · SKU: {offer.supplierSku}
        </p>

        {priceKnown && offer.pricePerSellUnit.value ? (
          <p className="price">
            {formatMoney(offer.pricePerSellUnit.value)}
            <small> / {offer.packaging.sellUnit.label}</small>
          </p>
        ) : (
          <p className="price price-unknown">Цена по запросу</p>
        )}

        <dl className="terms">
          <div>
            <dt>{messages.common.unitPrice}</dt>
            <dd>
              {up && up.comparable ? (
                <>
                  {formatMoney({ amount: up.perBaseUnitMinor, currency: "KZT" })} /{" "}
                  {up.baseUnit}
                  {!up.exactlyDivisible ? " (округлено)" : ""}
                </>
              ) : (
                <span className="muted">{messages.common.incomparable}</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Мин. / шаг</dt>
            <dd>
              {offer.packaging.moq} / {offer.packaging.orderStep}
            </dd>
          </div>
          <div>
            <dt>{messages.common.availability}</dt>
            <dd>{availabilityLabel(offer.availability)}</dd>
          </div>
        </dl>

        <div className="badge-row">
          <FreshnessBadge
            freshness={priceFreshness}
            observedAt={offer.pricePerSellUnit.observedAt}
            labelUpdated={`${messages.common.price} ${messages.common.updated}`}
            labelStale={messages.common.stale}
            labelUnknown={`${messages.common.price}: ${messages.common.notStated}`}
          />
          <FreshnessBadge
            freshness={availFreshness}
            observedAt={offer.availability.observedAt}
            labelUpdated={`${messages.common.availability} ${messages.common.updated}`}
            labelStale={`${messages.common.availability} ${messages.common.stale}`}
            labelUnknown={`${messages.common.availability}: ${messages.common.notStated}`}
          />
        </div>
        <p className="muted tiny">
          Возраст снимка: {relativeAge(offer.pricePerSellUnit.observedAt, nowIso)}
        </p>

        <details className="product-terms">
          <summary>Условия доставки</summary>
          {supplier ? (
            <DeliveryDisclosure supplier={supplier} context="catalog" />
          ) : (
            <p className="warn small" role="note">
              {messages.delivery.zoneUnknown}
            </p>
          )}
          <p className="muted tiny">{AVAILABILITY_IS_OBSERVATION_NOTICE}</p>
        </details>

        <div className="product-actions">
          <Field
            htmlFor={`qty-${offer.id as string}`}
            label={messages.common.quantity}
            hideLabel
            className="qty-field"
          >
            <input
              id={`qty-${offer.id as string}`}
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              inputMode="numeric"
            />
          </Field>
          {priceKnown ? (
            <Button variant="primary" onClick={handleAdd}>
              {messages.common.addToBasket}
              <Icon name="basket" size={15} />
            </Button>
          ) : (
            <ButtonLink to={`/catalog/${offer.id as string}`} variant="outline">
              Уточнить условия
            </ButtonLink>
          )}
        </div>
        {error ? (
          <p className="error small" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function BuyerCatalog(): ReactNode {
  const { state, repo, session, config, messages } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState<string>("__all__");
  const [sortByUnitPrice, setSortByUnitPrice] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const suppliersById = useMemo(
    () => new Map(state.suppliers.map((s) => [s.id as string, s])),
    [state.suppliers],
  );

  const categories = useMemo(
    () => [...new Set(state.products.map((p) => p.category))].sort(),
    [state.products],
  );

  const productsById = useMemo(
    () => new Map(state.products.map((p) => [p.id as string, p])),
    [state.products],
  );

  const basket = repo.getBasketForOrg(session);
  const basketCount = basket.lines.reduce((sum, line) => sum + line.quantity, 0);
  const location = repo.getBasketLocation(session);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rank = (state: "fresh" | "stale" | "unknown"): number =>
      state === "fresh" ? 0 : state === "stale" ? 1 : 2;
    const freshnessRank = (offer: SupplierOffer): number =>
      rank(
        evaluateFreshness(offer.pricePerSellUnit, config.demoNow, config.freshness).state,
      ) +
      rank(evaluateFreshness(offer.availability, config.demoNow, config.freshness).state);

    return repo
      .visibleCatalog()
      .filter((o) => {
        if (supplierId !== "__all__" && o.supplierId !== supplierId) return false;
        const product = productsById.get(o.productId);
        if (category !== null && product?.category !== category) return false;
        if (q.length === 0) return true;
        // The placeholder promises product, category and supplier search, so
        // every displayed label participates in the match.
        const supplier = suppliersById.get(o.supplierId);
        const haystack = [
          o.title,
          o.supplierSku,
          product?.category ?? "",
          supplier?.displayName ?? "",
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (sortByUnitPrice) {
          // «Цена по возрастанию» follows the advertised sell-unit price.
          const pa = a.pricePerSellUnit.value;
          const pb = b.pricePerSellUnit.value;
          if (!pa) return pb ? 1 : a.title.localeCompare(b.title, "ru");
          if (!pb) return -1;
          if (pa.amount !== pb.amount) return pa.amount - pb.amount;
          return a.title.localeCompare(b.title, "ru");
        }
        // «Сначала актуальные» uses the same independent freshness checks as
        // the cards: fresh rows first, then stale, then unknown.
        const diff = freshnessRank(a) - freshnessRank(b);
        if (diff !== 0) return diff;
        return a.title.localeCompare(b.title, "ru");
      });
  }, [
    repo,
    query,
    category,
    supplierId,
    sortByUnitPrice,
    productsById,
    suppliersById,
    config.demoNow,
    config.freshness,
  ]);

  function handleAdd(offerId: string, quantity: number): void {
    repo.addToBasket(session, offerId, quantity);
    setMessage("Позиция добавлена в корзину (демо).");
  }

  function resetFilters(): void {
    setQuery("");
    setCategory(null);
    setSupplierId("__all__");
    setSortByUnitPrice(false);
    setFiltersOpen(false);
  }

  return (
    <div className="catalog-page">
      <PageHeader
        eyebrow="Каталог · Алматы · демо"
        title={messages.catalog.heading}
        description="Выберите товары. Условия каждой группы будут видны до отправки."
        actions={
          <ButtonLink to="/basket" variant="outline">
            {messages.nav.basket} · {basketCount}
            <Icon name="basket" size={15} />
          </ButtonLink>
        }
      />

      <Notice tone="warn">{messages.delivery.catalogNote}</Notice>

      <div className="catalog-filters" role="search">
        <div className="catalog-search">
          <Icon name="search" size={18} />
          <Field
            htmlFor="catalog-search"
            label="Поиск по каталогу"
            hideLabel
            className="search-field"
          >
            <input
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Товар, категория или поставщик"
            />
          </Field>
        </div>
        <Field htmlFor="catalog-sort" label="Сортировка" hideLabel className="sort-field">
          <select
            id="catalog-sort"
            value={sortByUnitPrice ? "price" : "fresh"}
            onChange={(e) => setSortByUnitPrice(e.target.value === "price")}
          >
            <option value="fresh">Сначала актуальные</option>
            <option value="price">Цена по возрастанию</option>
          </select>
        </Field>
      </div>

      <div className="chips" aria-label="Категории">
        <button
          type="button"
          className={`chip ${category === null ? "active" : ""}`}
          aria-pressed={category === null}
          onClick={() => setCategory(null)}
        >
          Все товары
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className={`chip ${category === c ? "active" : ""}`}
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {message ? (
        <p className="info small" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}

      <div className="filter-toggle-row">
        <Button
          variant="outline"
          className="filter-toggle"
          aria-expanded={filtersOpen}
          aria-controls="catalog-filter-panel"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <Icon name="filter" size={15} />
          {filtersOpen ? "Скрыть фильтры" : "Фильтры"}
          {supplierId !== "__all__" || category !== null ? " · выбрано" : ""}
        </Button>
      </div>

      <div className="catalog-layout">
        <aside
          id="catalog-filter-panel"
          className={`filter-panel ${filtersOpen ? "filter-panel-open" : ""}`}
          aria-label="Фильтры каталога"
        >
          <h4>Поставщик</h4>
          <label>
            <input
              type="radio"
              name="supplier-filter"
              checked={supplierId === "__all__"}
              onChange={() => setSupplierId("__all__")}
            />
            Все поставщики
          </label>
          {state.suppliers.map((supplier) => (
            <label key={supplier.id}>
              <input
                type="radio"
                name="supplier-filter"
                checked={supplierId === supplier.id}
                onChange={() => setSupplierId(supplier.id)}
              />
              {supplier.displayName}
            </label>
          ))}

          <div className="divider" />

          <h4>Точка получения</h4>
          <p className="filter-location">{location?.name ?? "Точка не выбрана"}</p>
          <p className="muted tiny">
            Покрытие и стоимость доставки проверяются в корзине.
          </p>
        </aside>

        <div className="catalog-results">
          <div className="results-head">
            <span className="muted small">{rows.length} предложений · примеры</span>
            <StatusBadge label="₸ · KZT" tone="neutral" />
          </div>

          {rows.length === 0 ? (
            <EmptyState
              message="Ничего не нашли — попробуйте другое название или сбросьте фильтры."
              action={
                <Button variant="outline" onClick={resetFilters}>
                  Сбросить фильтры
                </Button>
              }
            />
          ) : (
            <ul className="catalog-list">
              {rows.map((offer) => (
                <li key={offer.id}>
                  <CatalogCard
                    offer={offer}
                    supplier={suppliersById.get(offer.supplierId as string)}
                    category={productsById.get(offer.productId)?.category}
                    nowIso={config.demoNow}
                    onAdd={handleAdd}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
