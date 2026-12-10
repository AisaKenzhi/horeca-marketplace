# AGENTS.md — working rules for this repository

This file tells an automated agent (or a human) how to work safely in the
HoReCa marketplace prototype. Read it before changing code.

## What this repository is

A **private, local P0 prototype** of a B2B HoReCa procurement marketplace for
Kazakhstan. It has two deliberately distinct surfaces:

1. The **default demo path** is a client-only React + TypeScript SPA that keeps
   all state in memory (optionally browser storage). It has **no backend, no
   database and no network calls**. All demo values are synthetic.
2. An **opt-in, local-only** Supabase account workspace exists alongside it
   (`/account`, `src/data/supabase/`, `supabase/migrations/`, `supabase/tests/`).
   It runs **only** when local Supabase environment variables are configured
   against a local stack. It stores only the user's own workspace/account
   records locally. **No hosted project, staging or production database has
   been linked or migrated.**

It is **not** a live marketplace. It does not create real orders, payments,
refunds, deliveries, reservations, or messages, and it does not contact any
supplier, buyer, partner, government, bank, or payment provider.

## Operational work

The [roadmap](docs/product-roadmap.md) includes hosted Supabase, backend
development, staging and production releases, provider and merchant setup,
registrations, supplier and customer contact, and real pilot operations.
Agents pick up these tasks as their technical and operational prerequisites
are met. Record reversible choices in the [decision log](docs/blocker-decision-briefs.md)
and keep independent work moving when access or an identity-bound step is pending.

Use environment-scoped credentials from secret storage at runtime; keep
credentials out of source control, docs, and logs. Use synthetic data in tests,
fixtures, and QA artifacts, and keep operational data in the appropriate
environment. Record the target, verification, and recovery plan for a release
or migration.

## Sources of truth

- The **code and the current HEAD** define actual behaviour.
- The Notion pages (`docs/product-scope.md` links the brief) carry product
  context. Keep relevant planning updates in sync with the repository.
- The target UI is defined by the [Product Ready design](docs/design/product-ready-design.md)
  and [clickable prototype](docs/design/product-ready-prototype.html). They
  supersede older UI docs and theme locks, not business rules or access checks.

## Architecture (keep it)

- `src/domain/` — pure domain rules (money, packaging, freshness, cart,
  revisions, order lifecycle, authorization, catalog import, reorder, errors).
  No I/O, no React.
- `src/data/` — the in-browser `Repository` (the single mutation point for the
  demo path) plus synthetic `seed.ts`. This is the "server boundary" for the
  prototype: every permission check lives here, not only in the UI.
- `src/data/supabase/` — opt-in account workspace adapter
  (`client.ts`, `validation.ts`, `workspace.ts`, `database.types.ts`). With
  `supabase/migrations/` (RLS, grants, RPC) and `supabase/tests/` (pgTAP), this
  is the boundary for the account path. It is not active on the demo path.
- `src/features/` — screens. The UI is **not** a security boundary. Never rely
  on hiding a button; re-check in the repository (demo path) or in RLS/grants/
  RPC (account path).
- `src/components/`, `src/app/` — shared UI, store, i18n.

Build backend and database additions on the existing boundaries. Document the
product need, access model, and migration and recovery steps. Track the
configured local, staging, and production targets separately.

## Rules that must stay true in code

- **Money** is integer minor units in KZT (`src/domain/money.ts`). Never use
  floating point for money.
- **Price/availability** are separate timestamped observations. Never present a
  stale or unknown value as current. A stale/changed price is a submit blocker
  that requires explicit buyer re-confirmation.
- **Sell unit, pack size, MOQ, step, supplier minimum, delivery fee, free
  threshold** are distinct fields. Never compare incompatible pack sizes without
  an exact coefficient.
- **Tenant isolation**: buyer orgs see only their own data; suppliers see only
  their own branch; a foreign id (URL or query) must return a safe
  not-found/forbidden, never a foreign object. On the account path the same rule
  is enforced by RLS, revoked grants and object checks in the request RPC —
  never by client-side filters alone.
- **Locations**: scope by the acting membership's org. Never infer the org from
  "the first location". A supplier's delivery zone must cover the selected
  location or the group is held back with an exact reason.
- **Parent procurement + independent suborders**: persistent parent entity;
  each suborder is one supplier. Partial confirm/reject/fulfil states aggregate
  without hiding any branch.
- **Idempotency**: side-effecting operations (submit, import, reorder) accept an
  idempotency key and must not double-create. Concurrency-sensitive writes take
  an `expectedVersion` and reject on mismatch instead of overwriting.
- **Errors**: use the typed catalogue in `src/domain/errors.ts`. Never show stack
  traces, secrets, PII, SQL, or foreign object ids to the user.
- **Audit** is append-only. Correct a mistake with a compensating event, not by
  editing history.
- **TypeScript** is strict. Do not silence errors with `any`,
  `unknown as`, `@ts-ignore`, or by weakening lint rules. Validate at input
  boundaries.
- **CSV import** treats the file as plain text: bounded size/rows, no formula or
  macro execution, no silent value "fixing", atomic apply (or an explicitly
  shown partial apply) and no duplicate rows on re-import.

## Mandatory roadmap workflow

Before any roadmap task, read [`docs/product-roadmap.md`](docs/product-roadmap.md)
and verify the remote integration HEAD and required checks. Promote the first
eligible queued task to `NEXT` yourself if necessary, then mark it
`IN PROGRESS`. Keep progress, tests, SHA and technical dependencies current.
Push your separate task or candidate branch and open a PR targeting the
integration feature branch. The `push` runs check the branch head SHA; record
`pull_request` checks on GitHub's synthetic merge commit separately. Mark
`READY FOR REVIEW` once the PR is ready. Merge only after required checks pass
and every Devin Review or other reviewer finding is handled: link the fix
commit or explain the rejection in the review thread. Open bug findings block
merge even when CI is green. Mark `DONE` only after a merge that meets both
conditions. Keep working on independent tasks while a check, review, or access
dependency is pending, in the roadmap's priority order.

## Verification before you finish

Run the full local gate:

```bash
npm run verify:full # format → lint → typecheck → coverage → build
npm run verify      # lint → typecheck → unit tests → build
npm run format      # format check
npm run e2e         # Playwright, desktop + mobile, against local preview
npm run e2e:ci      # local mock Supabase build + Playwright (what CI runs)
npx supabase db reset && npx supabase test db   # local pgTAP (needs Docker)
```

All applicable gates must be green. The commands above target local preview
and an ephemeral database; use environment-specific smoke checks for releases.
The E2E suite includes an automated accessibility gate
(`e2e/accessibility.spec.ts`) that asserts every reachable screen is free of
detectable WCAG 2.1 A/AA violations (axe-core). It does **not** replace a manual
screen-reader/keyboard pass. `.github/workflows/supabase-db.yml` also runs local
PostgREST/concurrency smoke scripts against an ephemeral local Postgres.

## Honesty about what tests prove

Local unit/component/E2E and local Supabase/pgTAP tests on synthetic data prove
the **local** implementation. They do **not** prove real demand, legal validity,
food safety, payment viability, or that any hosted/external service works. Never
claim otherwise. State the environment for each result: **local**, **staging**,
**pilot**, or **production**. A local pgTAP pass is a local result. Smoke and
restore checks in the separate `pilot` environment are pilot evidence, not a
substitute for staging or production checks.
