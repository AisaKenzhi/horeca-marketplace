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
import { ProductArt } from "@/components/ProductArt";
import { packKindForCategory } from "@/components/packKind";
import { Icon } from "@/components/icons";
import { availabilityLabel, describePackaging, relativeAge } from "@/components/format";
import {
  AVAILABILITY_IS_OBSERVATION_NOTICE,
  evaluateFreshness,
} from "@/domain/freshness";
import { defaultOrderQuantity, unitPrice } from "@/domain/packaging";
import { formatMoney } from "@/domain/money";
import { compareCatalogOffers, type CatalogSort } from "@/domain/catalog-sort";
import type { SupplierOffer, SupplierProfile } from "@/domain/entities";
import { DeliveryDisclosure } from "@/features/delivery/DeliveryDisclosure";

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
  const b = messages.buyerScreens;
  // Same rule as the detail page: the untouched default must already satisfy
  // MOQ and the order step, so one click never creates an invalid line.
  const [quantity, setQuantity] = useState<number>(() =>
    defaultOrderQuantity(offer.packaging),
  );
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
        <ProductArt kind={packKindForCategory(category)} />
        <span className="badge pack-badge">{describePackaging(offer, messages)}</span>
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
          <p className="price price-unknown">{b.catalog.priceOnRequest}</p>
        )}

        <dl className="terms">
          <div>
            <dt>{messages.common.unitPrice}</dt>
            <dd>
              {up && up.comparable ? (
                <>
                  {formatMoney({ amount: up.perBaseUnitMinor, currency: "KZT" })} /{" "}
                  {messages.format.units[up.baseUnit]}
                  {!up.exactlyDivisible ? b.shared.roundedSuffix : ""}
                </>
              ) : (
                <span className="muted">{messages.common.incomparable}</span>
              )}
            </dd>
          </div>
          <div>
            <dt>{b.catalog.minStep}</dt>
            <dd>
              {offer.packaging.moq} / {offer.packaging.orderStep}
            </dd>
          </div>
          <div>
            <dt>{messages.common.availability}</dt>
            <dd>{availabilityLabel(offer.availability, messages)}</dd>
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
          {b.catalog.snapshotAge}{" "}
          {relativeAge(offer.pricePerSellUnit.observedAt, nowIso, messages)}
        </p>

        <details className="product-terms">
          <summary>{b.catalog.deliveryTerms}</summary>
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
              {b.catalog.clarifyTerms}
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
  const b = messages.buyerScreens;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState<string>("__all__");
  const [sort, setSort] = useState<CatalogSort>("fresh");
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
      .sort(compareCatalogOffers(sort, config.demoNow, config.freshness));
  }, [
    repo,
    query,
    category,
    supplierId,
    sort,
    productsById,
    suppliersById,
    config.demoNow,
    config.freshness,
  ]);

  function handleAdd(offerId: string, quantity: number): void {
    repo.addToBasket(session, offerId, quantity);
    setMessage(b.shared.addedToBasket);
  }

  function resetFilters(): void {
    setQuery("");
    setCategory(null);
    setSupplierId("__all__");
    setSort("fresh");
    setFiltersOpen(false);
  }

  return (
    <div className="catalog-page">
      <PageHeader
        eyebrow={b.catalog.eyebrow}
        title={messages.catalog.heading}
        description={b.catalog.lead}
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
            label={b.catalog.searchLabel}
            hideLabel
            className="search-field"
          >
            <input
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={b.catalog.searchPlaceholder}
            />
          </Field>
        </div>
        <Field
          htmlFor="catalog-sort"
          label={b.catalog.sortLabel}
          hideLabel
          className="sort-field"
        >
          <select
            id="catalog-sort"
            value={sort}
            onChange={(e) =>
              setSort(e.target.value === "unitPrice" ? "unitPrice" : "fresh")
            }
          >
            <option value="fresh">{b.catalog.sortFresh}</option>
            <option value="unitPrice">{b.catalog.sortUnitPrice}</option>
          </select>
        </Field>
      </div>

      <div className="chips" aria-label={b.catalog.categoriesLabel}>
        <button
          type="button"
          className={`chip ${category === null ? "active" : ""}`}
          aria-pressed={category === null}
          onClick={() => setCategory(null)}
        >
          {b.catalog.allProducts}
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
          {filtersOpen ? b.catalog.hideFilters : b.catalog.filters}
          {supplierId !== "__all__" || category !== null
            ? ` · ${b.catalog.filterSelected}`
            : ""}
        </Button>
      </div>

      <div className="catalog-layout">
        <aside
          id="catalog-filter-panel"
          className={`filter-panel ${filtersOpen ? "filter-panel-open" : ""}`}
          aria-label={b.catalog.filtersLabel}
        >
          <h4>{b.catalog.supplierGroup}</h4>
          <label>
            <input
              type="radio"
              name="supplier-filter"
              checked={supplierId === "__all__"}
              onChange={() => setSupplierId("__all__")}
            />
            {b.catalog.allSuppliers}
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

          <h4>{b.catalog.locationGroup}</h4>
          <p className="filter-location">
            {location?.name ?? b.catalog.locationNotChosen}
          </p>
          <p className="muted tiny">{b.catalog.coverageNote}</p>
        </aside>

        <div className="catalog-results">
          <div className="results-head">
            <span className="muted small">
              {rows.length} {b.catalog.resultsSuffix}
            </span>
            <StatusBadge label="₸ · KZT" tone="neutral" />
          </div>

          {rows.length === 0 ? (
            <EmptyState
              message={b.catalog.empty}
              action={
                <Button variant="outline" onClick={resetFilters}>
                  {b.catalog.resetFilters}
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
