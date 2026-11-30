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

## Hard limits (do not cross without explicit, specific permission)

- Do **not** register a company or account, apply anywhere, or contact any third
  party.
- Do **not** create real orders, payments, refunds, payouts, reservations,
  bookings, deliveries, or real tariffs.
- Do **not** use production data, credentials, or keys; do **not** connect to a
  production database or apply migrations to one.
- Do **not** deploy, publish, create public resources, release, or change a git
  remote. For this roadmap, agents may push only their own task or candidate
  branch to the existing remote and open a PR into the integration feature
  branch. Writes to `main`, integration and other protected branches, and all
  merges remain owner-only.
- Do **not** pay for domains or any paid service.
- Do **not** put real personal, banking, tax, commercial, or food data into
  code, fixtures, logs, screenshots, or tests.

For Product Ready, do not ask the owner to decide these items. Leave prohibited
actions out of scope, use the safe local equivalent in the
[decision log](docs/blocker-decision-briefs.md), and continue with the next
independent task when needed. Record any new reversible default in `docs/`.
This rule does not grant permission to bypass any hard limit.

## Sources of truth

- The **code and the current HEAD** define actual behaviour.
- The Notion pages (`docs/product-scope.md` links the brief) are **product
  context only**; do not edit them.
- Do not treat this README or any doc as a spec that overrides the code.

## Architecture (keep it)

- `src/domain/` — pure domain rules (money, packaging, freshness, cart,
  revisions, order lifecycle, authorization, catalog import, reorder, errors).
  No I/O, no React.
- `src/data/` — the in-browser `Repository` (the single mutation point for the
  demo path) plus synthetic `seed.ts`. This is the "server boundary" for the
  prototype: every permission check lives here, not only in the UI.
- `src/data/supabase/` — opt-in, local-only account workspace adapter
  (`client.ts`, `validation.ts`, `workspace.ts`, `database.types.ts`). With
  `supabase/migrations/` (RLS, grants, RPC) and `supabase/tests/` (pgTAP), this
  is the boundary for the account path. It is not active on the demo path.
- `src/features/` — screens. The UI is **not** a security boundary. Never rely
  on hiding a button; re-check in the repository (demo path) or in RLS/grants/
  RPC (account path).
- `src/components/`, `src/app/` — shared UI, store, i18n.

Do not rewrite the app from scratch. Do not add or expand a backend/database
surface, link a hosted project, or perform external/production operations
without a documented, product-justified reason **and explicit permission**. The
existing local Supabase slice is a documented local-only exception; it does not
authorise staging or production use.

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
`READY FOR REVIEW` once the PR is ready and `DONE` only after owner merge
with green required checks. Keep working on independent tasks instead of
waiting for merge, design handoff, or approval of a local default. Never touch
`main`, live systems or real-world side effects under this plan.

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

All gates must be green. Playwright runs against the local preview server only,
never a public host. The E2E suite includes an automated accessibility gate
(`e2e/accessibility.spec.ts`) that asserts every reachable screen is free of
detectable WCAG 2.1 A/AA violations (axe-core). It does **not** replace a manual
screen-reader/keyboard pass. `.github/workflows/supabase-db.yml` also runs local
PostgREST/concurrency smoke scripts against an ephemeral local Postgres.

## Honesty about what tests prove

Local unit/component/E2E and local Supabase/pgTAP tests on synthetic data prove
the **local** implementation. They do **not** prove real demand, legal validity,
food safety, payment viability, or that any hosted/external service works. Never
claim otherwise. State clearly which of the three levels (local / staging /
production) a result belongs to; pgTAP passing locally is a **local** result.
