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
  type CatalogImportChange,
  type CatalogImportIssue,
  type EnrichedRowStatus,
  type ExistingOfferSnapshot,
  type ResolvedImport,
} from "@/domain/catalogImport";
import { toSafeError } from "@/domain/errors";
import { canEditSupplierCatalog } from "@/domain/authorization";
import { actingSupplierId, ownOffers } from "@/features/supplier/supplierData";
import { SupplierNoAccess } from "@/features/supplier/SupplierSafeStates";
import type { Messages } from "@/app/i18n";

type ImportScreenCopy = Messages["supplierScreens"]["importScreen"];

/**
 * Fill every `{token}` in one pass with a callback. A callback replacement is
 * used literally: a product title such as `Salt $& Pepper` or `Pack {price}`
 * is never re-scanned, and `$&`/`$1` are not treated as replacement patterns.
 * Chained `String.replace` calls would rewrite those titles, so the preview
 * could show different values than the ones an apply actually writes.
 */
function fillTemplate(
  template: string,
  values: Readonly<Record<string, string>>,
): string {
  return template.replace(/\{(\w+)\}/gu, (token, name: string) => {
    const value = values[name];
    return value === undefined ? token : value;
  });
}

/**
 * Import diagnostics come from the domain as stable codes. Render them from
 * the active locale catalogue so a Kazakh preview never prints a Russian
 * repair instruction; the validation rules themselves are unchanged.
 */
function importIssueLabel(issue: CatalogImportIssue, copy: ImportScreenCopy): string {
  const values = (issue.values ?? []).join(", ");
  switch (issue.code) {
    case "missing_columns":
      return fillTemplate(copy.issueMissingColumns, { columns: values });
    case "sku_required":
      return copy.issueSkuRequired;
    case "units_positive":
      return copy.issueUnitsPositive;
    case "pack_amount_positive":
      return copy.issuePackAmountPositive;
    case "base_unit_invalid":
      return copy.issueBaseUnitInvalid;
    case "price_positive":
      return copy.issuePricePositive;
    case "price_fraction":
      return copy.issuePriceFraction;
    case "moq_positive":
      return copy.issueMoqPositive;
    case "step_positive":
      return copy.issueStepPositive;
    case "availability_invalid":
      return copy.issueAvailabilityInvalid;
  }
}

function importChangeLabel(change: CatalogImportChange, copy: ImportScreenCopy): string {
  switch (change.kind) {
    case "new_position":
      return fillTemplate(copy.changeNewPosition, {
        title: change.title,
        price: String(change.price),
      });
    case "title":
      return fillTemplate(copy.changeTitle, { from: change.from, to: change.to });
    case "price":
      return fillTemplate(copy.changePrice, {
        from: change.from === null ? copy.changePriceUnknown : String(change.from),
        to: String(change.to),
      });
    case "moq":
      return fillTemplate(copy.changeMoq, {
        from: String(change.from),
        to: String(change.to),
      });
    case "step":
      return fillTemplate(copy.changeStep, {
        from: String(change.from),
        to: String(change.to),
      });
  }
}

function importStatusLabel(status: EnrichedRowStatus, copy: ImportScreenCopy): string {
  switch (status) {
    case "added":
      return copy.statusAdded;
    case "updated":
      return copy.statusUpdated;
    case "unchanged":
      return copy.statusUnchanged;
    case "error":
      return copy.statusError;
  }
}

/**
 * A preview id must be unique for the whole browser session, not just for one
 * mount: leaving the screen and coming back resets component state, and the
 * demo clock is frozen, so a per-mount counter would re-use an earlier
 * preview's idempotency key and silently replay its job for a different file.
 */
let previewSequence = 0;

export function SupplierImport(): ReactNode {
  const { state, repo, session, membership, messages } = useApp();
  const copy = messages.supplierScreens.common;
  const upload = messages.supplierScreens.importScreen;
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
          title={upload.title}
          description={upload.descriptionShort}
          actions={
            <Link className="btn btn-ghost" to="/supplier/catalog">
              {copy.myCatalog}
            </Link>
          }
        />
        <Notice tone="warn">{upload.noAccessNotice}</Notice>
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
        title={upload.title}
        description={upload.description}
        actions={
          <Link className="btn btn-ghost" to="/supplier/catalog">
            {copy.myCatalog}
          </Link>
        }
      />

      <div className="two-col">
        <div className="stack">
          <section className="card" aria-labelledby="supplier-import-file">
            <p className="eyebrow muted">{upload.stepEyebrow}</p>
            <h2 className="card-title mt8" id="supplier-import-file">
              {upload.pasteHeading}
            </h2>
            <Notice tone="info">{upload.safetyNotice}</Notice>
            <label className="field mt16">
              <span>{upload.csvLabel}</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={8}
                className="csv-input"
                spellCheck={false}
              />
            </label>
            <p className="muted small">{upload.columnsNote}</p>
            <div className="action-row">
              <Button variant="primary" onClick={runPreview}>
                {upload.previewButton}
              </Button>
            </div>
          </section>

          <section className="card" aria-labelledby="supplier-import-preview">
            <div className="between wrap">
              <h2 className="card-title" id="supplier-import-preview">
                {upload.previewHeading}
              </h2>
              <StatusBadge
                label={applied ? upload.badgeApplied : upload.badgeNothingApplied}
                tone={applied ? "success" : "info"}
              />
            </div>

            {result ? (
              <>
                <p className="flex wrap mt16 mb" aria-live="polite">
                  <StatusBadge
                    label={`${result.summary.added} ${upload.addedSuffix}`}
                    tone="success"
                  />
                  <StatusBadge
                    label={`${result.summary.updated} ${upload.updatedSuffix}`}
                    tone="info"
                  />
                  <StatusBadge
                    label={`${result.summary.unchanged} ${upload.unchangedSuffix}`}
                    tone="neutral"
                  />
                  <StatusBadge
                    label={`${result.summary.errors} ${upload.errorsSuffix}`}
                    tone={result.summary.errors > 0 ? "error" : "neutral"}
                  />
                  <StatusBadge
                    label={`${result.summary.skipped} ${upload.skippedSuffix}`}
                    tone="neutral"
                  />
                </p>
                <div className="table-wrap" role="region" aria-label={upload.resultAria}>
                  <table className="table">
                    <caption className="sr-only">{upload.resultCaption}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{upload.colRow}</th>
                        <th scope="col">{upload.colSku}</th>
                        <th scope="col">{upload.colStatus}</th>
                        <th scope="col">{upload.colChanges}</th>
                        <th scope="col">{upload.colErrors}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.map((row) => (
                        <tr key={row.rowNumber}>
                          <td data-label={upload.colRow}>{row.rowNumber}</td>
                          <td data-label={upload.colSku}>{row.sku ?? "—"}</td>
                          <td data-label={upload.colStatus}>
                            {importStatusLabel(row.status, upload)}
                          </td>
                          <td data-label={upload.colChanges}>
                            {row.changeDetails.length > 0
                              ? row.changeDetails
                                  .map((change) => importChangeLabel(change, upload))
                                  .join("; ")
                              : row.changes.join("; ") || "—"}
                          </td>
                          <td data-label={upload.colErrors}>
                            {row.issues.length > 0
                              ? row.issues
                                  .map((issue) => importIssueLabel(issue, upload))
                                  .join("; ")
                              : row.errors.join("; ") || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Notice tone={result.summary.errors > 0 ? "danger" : "success"}>
                  {result.summary.errors > 0
                    ? `${upload.errorsPrefix}${result.summary.errors}${upload.errorsSuffixFull}`
                    : result.summary.added + result.summary.updated === 0
                      ? upload.noChanges
                      : upload.noErrors}
                </Notice>
              </>
            ) : (
              <p className="muted mt16">{upload.previewFirst}</p>
            )}

            <div className="action-row mt16">
              <Button
                variant="primary"
                onClick={apply}
                disabled={!canApply}
                title={
                  result && result.summary.errors > 0
                    ? upload.fixErrorsTitle
                    : result && result.summary.added + result.summary.updated === 0
                      ? upload.noChangesTitle
                      : undefined
                }
              >
                {messages.supplier.importCsv}
                {upload.applySuffix}
              </Button>
            </div>

            {applied ? (
              <p className="ok" role="status">
                {upload.appliedPrefix}
                {applied}
                {upload.appliedSuffix}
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
            {upload.safetyHeading}
          </h2>
          <ul className="list-simple mt16">
            <li>
              <strong>{upload.checkTitle}</strong>
              <span className="muted small">{upload.checkBody}</span>
            </li>
            <li>
              <strong>{upload.compareTitle}</strong>
              <span className="muted small">{upload.compareBody}</span>
            </li>
            <li>
              <strong>{upload.atomicTitle}</strong>
              <span className="muted small">{upload.atomicBody}</span>
            </li>
          </ul>
          <p className="small muted">{upload.csvPlainNote}</p>
        </aside>
      </div>
    </div>
  );
}
