/**
 * DESIGN-SUPPLIER-01: CSV import for the supplier's own catalog.
 *
 * The file is treated as plain text: bounded by the domain validator, no
 * formulas/macros, no silent value fixing. Apply is atomic — any blocking error
 * writes nothing — and re-importing the same file does not create duplicates.
 * The repository remains the permission and idempotency boundary.
 */
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/app/store";
import { Button, Notice, PageHeader, StatusBadge } from "@/components/primitives";
import {
  CSV_TEMPLATE,
  parseCatalogCsv,
  resolveImportRows,
  type ExistingOfferSnapshot,
  type ResolvedImport,
} from "@/domain/catalogImport";
import { toSafeError } from "@/domain/errors";
import { canEditSupplierCatalog } from "@/domain/authorization";
import { actingSupplierId, ownOffers } from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";

/**
 * A preview id must be unique for the whole browser session, not just for one
 * mount: leaving the screen and coming back resets component state, and the
 * demo clock is frozen, so a per-mount counter would re-use an earlier
 * preview's idempotency key and silently replay its job for a different file.
 */
let previewSequence = 0;

export function SupplierImport(): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const supplierId = actingSupplierId(membership);
  const [text, setText] = useState(CSV_TEMPLATE);
  const [result, setResult] = useState<ResolvedImport | null>(null);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [applied, setApplied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (supplierId === null) return <SupplierNoAccess />;
  const activeSupplierId = supplierId;

  const canImport = canEditSupplierCatalog(membership, activeSupplierId);
  if (!canImport) {
    return (
      <div className="stack">
        <PageHeader
          title="Импорт каталога"
          description="CSV → проверка → сравнение → применение."
          actions={
            <Link className="btn btn-ghost" to="/supplier/catalog">
              Мой каталог
            </Link>
          }
        />
        <Notice tone="warn">
          Импорт доступен только демо-роли с правом редактирования каталога. Ваша роль
          может только просматривать каталог.
        </Notice>
      </div>
    );
  }

  const existingSnapshots: ExistingOfferSnapshot[] = ownOffers(
    state,
    activeSupplierId,
  ).map((offer) => ({
    sku: offer.supplierSku,
    title: offer.title,
    pricePerSellUnit: offer.pricePerSellUnit.value?.amount ?? null,
    moq: offer.packaging.moq,
    orderStep: offer.packaging.orderStep,
  }));

  function runPreview(): void {
    setApplied(null);
    setError(null);
    const parsed = parseCatalogCsv(text, {
      existingSkus: existingSnapshots.map((offer) => offer.sku),
    });
    setResult(resolveImportRows(parsed, existingSnapshots));
    // One idempotency key per preview: retrying the same apply is a no-op,
    // while a new preview — even after a remount — may apply a changed file.
    previewSequence += 1;
    setPreviewVersion(previewSequence);
  }

  function apply(): void {
    if (!result) return;
    try {
      const { jobId } = repo.applyCatalogImport(
        {
          ...session,
          idempotencyKey: `import-${activeSupplierId}-${session.nowIso}-${previewVersion}`,
        },
        activeSupplierId,
        result.resolved,
        {
          added: result.summary.added,
          updated: result.summary.updated,
          errors: result.summary.errors,
          skipped: result.summary.skipped,
        },
        result.rows.map((row) => ({
          rowNumber: row.rowNumber,
          status: row.status === "unchanged" ? "skipped" : row.status,
          errors: row.errors,
          sku: row.sku,
        })),
      );
      setApplied(jobId);
    } catch (e) {
      setError(toSafeError(e).message);
    }
  }

  const canApply =
    result !== null &&
    result.summary.errors === 0 &&
    result.summary.added + result.summary.updated > 0;

  return (
    <div className="stack">
      <PageHeader
        title="Импорт каталога"
        description="CSV → проверка → сравнение → применение. Никаких молчаливых исправлений."
        actions={
          <Link className="btn btn-ghost" to="/supplier/catalog">
            Мой каталог
          </Link>
        }
      />

      <div className="two-col">
        <div className="stack">
          <section className="card" aria-labelledby="supplier-import-file">
            <p className="eyebrow muted">Шаг 1 / 3</p>
            <h2 className="card-title mt8" id="supplier-import-file">
              Вставьте CSV
            </h2>
            <Notice tone="info">
              Импорт выполняется локально, ничего не отправляется. Подозрительные значения
              отклоняются, а не исправляются автоматически. Формулы обезвреживаются,
              макросы не исполняются. Применение атомарное: при любой ошибке не
              записывается ничего.
            </Notice>
            <label className="field mt16">
              <span>CSV (шаблон уже заполнен демо-строкой)</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={8}
                className="csv-input"
                spellCheck={false}
              />
            </label>
            <p className="muted small">
              Колонки: SKU, название, категория, единица продажи, количество единиц,
              вес/объём, базовая единица, цена, минимум, шаг, наличие.
            </p>
            <div className="action-row">
              <Button variant="primary" onClick={runPreview}>
                Предпросмотр и проверка
              </Button>
            </div>
          </section>

          <section className="card" aria-labelledby="supplier-import-preview">
            <div className="between wrap">
              <h2 className="card-title" id="supplier-import-preview">
                Предпросмотр изменений
              </h2>
              <StatusBadge
                label={applied ? "Применено в демо" : "Ничего не применено"}
                tone={applied ? "success" : "info"}
              />
            </div>

            {result ? (
              <>
                <p className="flex wrap mt16 mb" aria-live="polite">
                  <StatusBadge label={`${result.summary.added} новых`} tone="success" />
                  <StatusBadge
                    label={`${result.summary.updated} обновлено`}
                    tone="info"
                  />
                  <StatusBadge
                    label={`${result.summary.unchanged} без изменений`}
                    tone="neutral"
                  />
                  <StatusBadge
                    label={`${result.summary.errors} ошибок`}
                    tone={result.summary.errors > 0 ? "error" : "neutral"}
                  />
                  <StatusBadge
                    label={`${result.summary.skipped} пропущено`}
                    tone="neutral"
                  />
                </p>
                <div
                  className="table-wrap"
                  role="region"
                  aria-label="Результат проверки CSV"
                >
                  <table className="table">
                    <caption className="sr-only">Результат проверки CSV</caption>
                    <thead>
                      <tr>
                        <th scope="col">Строка</th>
                        <th scope="col">SKU</th>
                        <th scope="col">Статус</th>
                        <th scope="col">Изменения</th>
                        <th scope="col">Ошибки</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.map((row) => (
                        <tr key={row.rowNumber}>
                          <td data-label="Строка">{row.rowNumber}</td>
                          <td data-label="SKU">{row.sku ?? "—"}</td>
                          <td data-label="Статус">{row.status}</td>
                          <td data-label="Изменения">{row.changes.join("; ") || "—"}</td>
                          <td data-label="Ошибки">{row.errors.join("; ") || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Notice tone={result.summary.errors > 0 ? "danger" : "success"}>
                  {result.summary.errors > 0
                    ? `Импорт не применён. Исправьте ошибки в ${result.summary.errors} строках. Каталог не меняется.`
                    : result.summary.added + result.summary.updated === 0
                      ? "Изменений нет. Повтор файла не создаёт дубликаты."
                      : "Ошибок нет. Применение одной операцией; повтор файла не создаёт дубликаты."}
                </Notice>
              </>
            ) : (
              <p className="muted mt16">
                Сначала проверьте CSV. До применения каталог не меняется.
              </p>
            )}

            <div className="action-row mt16">
              <Button
                variant="primary"
                onClick={apply}
                disabled={!canApply}
                title={
                  result && result.summary.errors > 0
                    ? "Сначала исправьте ошибки"
                    : result && result.summary.added + result.summary.updated === 0
                      ? "Нет изменений для применения"
                      : undefined
                }
              >
                {messages.supplier.importCsv}: применить
              </Button>
            </div>

            {applied ? (
              <p className="ok" role="status">
                Демо-импорт применён локально (задание {applied}). Повторный импорт того
                же файла не создаёт дублей. Данные живут только в этой сессии.
              </p>
            ) : null}
            {error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : null}
          </section>
        </div>

        <aside className="card" aria-labelledby="supplier-import-safety">
          <h2 className="card-title" id="supplier-import-safety">
            Без неожиданностей
          </h2>
          <ul className="list-simple mt16">
            <li>
              <strong>Проверка</strong>
              <span className="muted small">
                Размер, строки, обязательные поля, единицы
              </span>
            </li>
            <li>
              <strong>Сравнение</strong>
              <span className="muted small">
                Новые / обновлённые / без изменений / ошибки
              </span>
            </li>
            <li>
              <strong>Атомарное применение</strong>
              <span className="muted small">Одна версия каталога без дублей</span>
            </li>
          </ul>
          <p className="small muted">
            CSV — текст, формулы не исполняются. XLSX и 1С не обещаются.
          </p>
        </aside>
      </div>
    </div>
  );
}
