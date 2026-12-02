/**
 * DESIGN-SUPPLIER-01: supplier overview.
 *
 * Only the acting supplier's own aggregates — no GMV, revenue or another
 * supplier's branches. Values are synthetic demo data; an empty state is
 * honest rather than a fabricated request.
 */
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import {
  ButtonLink,
  EmptyState,
  MoneyText,
  PageHeader,
  StatusBadge,
  StatusPill,
} from "@/components/primitives";
import { suborderGoods } from "@/features/buyer/procurementGoods";
import {
  actingSupplierId,
  assemblyRoute,
  currentRevision,
  formatObservedAt,
  offerFreshness,
  ownOffers,
  ownSuborders,
  supplierProfile,
} from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";
import type { SupplierSuborder } from "@/domain/entities";

function needsAttention(suborder: SupplierSuborder): boolean {
  return (
    suborder.status === "awaiting_supplier" ||
    suborder.status === "change_proposed" ||
    suborder.status === "awaiting_buyer_decision"
  );
}

export function SupplierOverview(): ReactNode {
  const { state, session, membership, messages } = useApp();
  const supplierId = actingSupplierId(membership);

  const offers = useMemo(() => ownOffers(state, supplierId), [state, supplierId]);
  const suborders = useMemo(() => ownSuborders(state, supplierId), [state, supplierId]);
  const supplier = supplierProfile(state, supplierId);

  if (supplierId === null) return <SupplierNoAccess />;

  const newRequests = suborders.filter((s) => s.status === "awaiting_supplier");
  const inProgress = suborders.filter(
    (s) =>
      s.fulfillmentStatus === "packing" || s.fulfillmentStatus === "ready_for_handover",
  );
  const stalePrices = offers.filter(
    (offer) => offerFreshness(offer, session.nowIso).price.state !== "fresh",
  );
  const attention = suborders
    .filter(needsAttention)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Поставщик · демо"
        title="Хороший день для новых заявок"
        description="Сначала — требующие решения. Все значения ниже синтетические."
        actions={
          <ButtonLink to="/supplier/import" variant="primary">
            {messages.supplier.navImport}
          </ButtonLink>
        }
      />

      <div className="summary" role="group" aria-label="Сводка заявок поставщика">
        <div className={`stat ${newRequests.length > 0 ? "highlight" : ""}`}>
          <p className="eyebrow">Новые заявки</p>
          <p className="value">{newRequests.length}</p>
          <p className="label">Ждут ответа в демо</p>
        </div>
        <div className="stat">
          <p className="eyebrow">В сборке</p>
          <p className="value">{inProgress.length}</p>
          <p className="label">Независимые группы</p>
        </div>
        <div className="stat">
          <p className="eyebrow">Нужно обновить цены</p>
          <p className="value">{stalePrices.length}</p>
          <p className="label">Не публикуем как актуальные</p>
        </div>
      </div>

      <div className="two-col">
        <section className="card" aria-labelledby="supplier-attention">
          <div className="between mb">
            <h2 className="card-title" id="supplier-attention">
              Требуют внимания
            </h2>
            <Link className="textlink" to="/supplier/orders">
              Все заявки →
            </Link>
          </div>
          {attention.length === 0 ? (
            <EmptyState message="Новых демо-заявок нет. Отправьте корзину под ролью покупателя." />
          ) : (
            <ul className="listcard-list">
              {attention.map((suborder) => {
                const revision = currentRevision(state, suborder);
                const lines =
                  suborder.confirmedLines?.length ?? revision?.lines.length ?? 0;
                const goods = suborderGoods(suborder, state.revisions);
                return (
                  <li key={suborder.id} className="listcard">
                    <div className="grow">
                      <strong>{suborder.id}</strong>
                      <p className="muted small">
                        {formatObservedAt(suborder.createdAt)} · {lines}{" "}
                        {lines === 1 ? "строка" : "строк"} ·{" "}
                        {goods ? <MoneyText value={goods} /> : "Сумма не определена"}
                      </p>
                    </div>
                    <StatusPill
                      label={
                        suborder.status === "awaiting_supplier"
                          ? "Новая"
                          : "Ожидает решения покупателя"
                      }
                      tone={suborder.status === "awaiting_supplier" ? "info" : "warn"}
                    />
                    <Link
                      className="btn btn-ghost"
                      to={assemblyRoute(suborder) ?? `/supplier/orders/${suborder.id}`}
                    >
                      {assemblyRoute(suborder) ? "Сборка" : "Рассмотреть"}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="stack">
          <section className="card" aria-labelledby="supplier-catalog-summary">
            <div className="between">
              <h2 className="card-title" id="supplier-catalog-summary">
                Каталог
              </h2>
              <StatusBadge label="Черновик (демо)" tone="demo" />
            </div>
            <div className="costrow mt16">
              <span>Предложений в демо</span>
              <strong>{offers.length}</strong>
            </div>
            <div className="costrow">
              <span>С устаревшей ценой</span>
              <StatusBadge
                label={String(stalePrices.length)}
                tone={stalePrices.length > 0 ? "warning" : "neutral"}
              />
            </div>
            <Link className="textlink" to="/supplier/catalog">
              Проверить предложения →
            </Link>
          </section>

          <section className="card soft" aria-labelledby="supplier-profile-summary">
            <h2 className="card-title" id="supplier-profile-summary">
              Ваш профиль
            </h2>
            <p className="small muted mt16">
              Проверка профиля и проверка качества товара — разные процессы.
            </p>
            <p className="mt16">
              <StatusBadge label="Не проверен · черновик" tone="warning" />
            </p>
            <p className="muted small mt8">
              {supplier?.displayName ?? "Демо-поставщик"} · витрина не опубликована
            </p>
            <Link className="textlink" to="/supplier/profile">
              Открыть профиль →
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
