import { describe, expect, it } from "vitest";
import {
  buildInitialState,
  Repository,
  type ResolvedImportOffer,
  type SessionContext,
} from "@/data/repository";
import {
  baskets,
  buyerLists,
  buyerLocations,
  memberships,
  notifications,
  offers,
  organizations,
  products,
  suppliers,
} from "@/data/seed";
import { AppError } from "@/domain/errors";
import { PERSISTENT_IMPORT_LIMITS } from "@/domain/catalogImport";
import { asSupplierId } from "@/domain/ids";

const catalogOperator = memberships.find((m) => m.id === "mem-sup-alpha-cat")!;
const supplierAlphaId = asSupplierId("sup-alpha");

function makeRepo(
  overrides: ConstructorParameters<typeof Repository>[1] = {},
): Repository {
  return new Repository(
    buildInitialState({
      organizations,
      buyerLocations,
      memberships,
      suppliers,
      products,
      offers,
      buyerLists,
      baskets,
      notifications,
    }),
    overrides,
  );
}

function context(nowIso: string, idempotencyKey?: string): SessionContext {
  return idempotencyKey
    ? { membership: catalogOperator, nowIso, idempotencyKey }
    : { membership: catalogOperator, nowIso };
}

function row(sku: string): ResolvedImportOffer {
  return {
    sku,
    title: `Synthetic ${sku}`,
    category: "Synthetic",
    sellUnitLabel: "sack",
    unitsPerSellUnit: 1,
    packAmount: 5,
    packBaseUnit: "kg",
    pricePerSellUnit: 1_000,
    moq: 1,
    orderStep: 1,
    availability: "in_stock",
  };
}

function apply(
  repo: Repository,
  ctx: SessionContext,
  rows: readonly ResolvedImportOffer[] = [row("ABUSE-1")],
  parsedRows: Parameters<Repository["applyCatalogImport"]>[4] = [],
) {
  return repo.applyCatalogImport(
    ctx,
    supplierAlphaId,
    rows,
    { added: rows.length, updated: 0, errors: 0, skipped: 0 },
    parsedRows,
  );
}

function rateLimitCodes(run: () => unknown): string[] {
  try {
    run();
    return [];
  } catch (error: unknown) {
    return error instanceof AppError ? [error.code] : ["not-an-app-error"];
  }
}

describe("repository: local abuse limits", () => {
  it("runs the normal scenario and only then rejects the burst over the limit", () => {
    const repo = makeRepo({
      apply_catalog_import: {
        rateWindowMs: 60_000,
        rateMax: 2,
        quotaWindowMs: 86_400_000,
        quotaMax: 100,
      },
    });
    apply(repo, context("2026-12-03T12:00:00.000Z", "abuse-1"), [row("ABUSE-1")]);
    apply(repo, context("2026-12-03T12:00:01.000Z", "abuse-2"), [row("ABUSE-2")]);
    expect(
      rateLimitCodes(() => apply(repo, context("2026-12-03T12:00:02.000Z", "abuse-3"))),
    ).toEqual(["rate_limited"]);
    // The denied call wrote nothing.
    expect(repo.getState().importJobs).toHaveLength(2);
    const error = (() => {
      try {
        apply(repo, context("2026-12-03T12:00:03.000Z", "abuse-4"));
      } catch (caught: unknown) {
        return caught;
      }
      return null;
    })();
    expect(error).toBeInstanceOf(AppError);
    if (error instanceof AppError) {
      expect(error.context.retryAfterSeconds).toBeGreaterThan(0);
      expect(error.message).not.toContain("ABUSE");
    }
  });

  it("lets an idempotent retry through even after the burst limit is reached", () => {
    const repo = makeRepo({
      apply_catalog_import: {
        rateWindowMs: 60_000,
        rateMax: 1,
        quotaWindowMs: 86_400_000,
        quotaMax: 100,
      },
    });
    const first = apply(repo, context("2026-12-03T12:00:00.000Z", "retry-key"), [
      row("RETRY-1"),
    ]);
    const replay = apply(repo, context("2026-12-03T12:00:05.000Z", "retry-key"), [
      row("RETRY-1"),
    ]);
    expect(replay.jobId).toBe(first.jobId);
    expect(repo.getState().importJobs).toHaveLength(1);
  });

  it("enforces the daily tenant quota across windows and resets the next day", () => {
    const repo = makeRepo({
      apply_catalog_import: {
        rateWindowMs: 60_000,
        rateMax: 100,
        quotaWindowMs: 86_400_000,
        quotaMax: 1,
      },
    });
    apply(repo, context("2026-12-03T12:00:00.000Z", "quota-1"), [row("QUOTA-1")]);
    expect(
      rateLimitCodes(() =>
        apply(repo, context("2026-12-03T12:05:00.000Z", "quota-2"), [row("QUOTA-2")]),
      ),
    ).toEqual(["rate_limited"]);
    apply(repo, context("2026-12-04T12:00:00.000Z", "quota-3"), [row("QUOTA-3")]);
    expect(repo.getState().importJobs).toHaveLength(2);
  });

  it("rejects resolved rows above the persistent CSV row cap at the write boundary", () => {
    const repo = makeRepo();
    const tooMany = Array.from(
      { length: PERSISTENT_IMPORT_LIMITS.maxRows + 1 },
      (_, index) => row(`TOO-MANY-${index}`),
    );
    expect(
      rateLimitCodes(() =>
        apply(repo, context("2026-12-03T12:00:00.000Z", "csv-1"), tooMany),
      ),
    ).toEqual(["validation"]);
    expect(repo.getState().importJobs).toHaveLength(0);
  });

  it("rejects a parsed row list above the persistent CSV row cap", () => {
    const repo = makeRepo();
    const parsedRows = Array.from(
      { length: PERSISTENT_IMPORT_LIMITS.maxRows + 1 },
      (_, index) => ({
        rowNumber: index + 2,
        status: "added" as const,
        errors: [] as const,
        sku: `PARSED-${index}`,
      }),
    );
    expect(
      rateLimitCodes(() =>
        apply(
          repo,
          context("2026-12-03T12:00:00.000Z", "csv-2"),
          [row("PARSED-1")],
          parsedRows,
        ),
      ),
    ).toEqual(["validation"]);
    expect(repo.getState().importJobs).toHaveLength(0);
  });
});
