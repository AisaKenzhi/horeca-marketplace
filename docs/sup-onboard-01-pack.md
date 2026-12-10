# SUP-ONBOARD-01 — supplier onboarding lifecycle

**Status:** local engineering slice, 2026-12-02. Environment: local Supabase stack,
local preview and synthetic fixtures only. This is **not** a legal verification,
quality certification, supplier admission or a real supplier onboarding. No hosted
project, staging or production database was touched and no real supplier was
contacted.

**Code boundary:**

- `supabase/migrations/20261202110000_supplier_onboarding_lifecycle.sql`
- `supabase/tests/supplier_onboarding.test.sql`
- `src/data/supabase/workspace.ts` (`submitSupplierProfileForReview`)
- `src/features/account/AccountWorkspace.tsx` (status copy, submit action)
- `src/features/account/SupplierCatalogImportPanel.tsx` (import stays pending/approved)

## 1. Lifecycle

| State      | Who sets it                            | What the supplier sees                                 | What buyers/moderators see                     |
| ---------- | -------------------------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| `draft`    | created by the supplier owner/admin    | «Черновик», submit button, catalog draft editing       | nothing — profile and offers are not published |
| `pending`  | supplier submits via the review RPC    | «На проверке», no submit button, drafts still editable | profile in the moderator queue for review      |
| `approved` | platform moderator decision (RPC only) | «Одобрена», price/availability + publish controls      | published offers of an approved supplier       |
| `rejected` | platform moderator decision (RPC only) | «Отклонена», reason kept in the review log, resubmit   | nothing until a later approval                 |

Transitions are enforced in the database:

- `draft -> pending` and `rejected -> pending` through
  `submit_supplier_profile_for_review(uuid)`, which requires the acting user to be
  `owner`/`admin` of the supplier organization and locks the profile row.
- `pending -> approved|rejected` only through `decide_supplier_verification`, which
  requires a moderator granted by a trusted SQL role. A supplier can never moderate
  its own organization, and a demo persona, query string or user metadata cannot
  grant moderation.
- A `pending` profile cannot be submitted twice (`55000 already pending`), and an
  `approved` profile cannot be resubmitted (`23514 profile is not submittable`).
- A decision must name the application the moderator reviewed:
  `decide_supplier_verification` takes the latest `submission_id` from
  `list_pending_supplier_profiles`, locks the profile row and rejects a superseded
  application (`55000 application_changed`). A moderator still looking at the
  rejected application therefore cannot approve a resubmitted one; the queue is
  reloaded instead.
- Creation always inserts a `draft`; the insert policy rejects a self-assigned
  verification status, a buyer organization and a duplicate profile.

Submission is append-only history: `private.supplier_profile_submissions` records
one row per application (`organization_id`, `submitted_by`, `created_at`, monotonic
`submission_seq`), cannot be updated or deleted, has no client grants, and keeps a
resubmission from overwriting when or how often a profile was sent to review.
Because it is immutable history, a closing account referenced by a submission is
pseudonymized rather than deleted (see `docs/privacy-01-data-inventory.md`).

Review feedback: the acting supplier owner/admin reads the latest outcome through
`latest_supplier_profile_review`, so a rejected supplier sees the moderator's reason
next to the resubmit action. The moderator's identity and internal event rows stay
private; the decision event records the reviewed `submission_id`.

## 2. Permissions

| Action                              | owner | admin | catalog_operator | order_operator | buyer | moderator |
| ----------------------------------- | ----- | ----- | ---------------- | -------------- | ----- | --------- |
| Create the supplier profile         | yes   | yes   | no               | no             | no    | no        |
| Submit / resubmit for review        | yes   | yes   | no               | no             | no    | no        |
| Edit profile display name           | yes   | yes   | no               | no             | no    | no        |
| Create a draft catalog offer        | yes   | yes   | yes              | no             | no    | no        |
| Publish / edit price & availability | yes\* | yes\* | yes\*            | no             | no    | no        |
| CSV import (pending/approved only)  | yes\* | yes\* | yes\*            | no             | no    | no        |
| Approve / reject a pending profile  | no    | no    | no               | no             | no    | yes\*\*   |

\* only for the acting supplier's own organization and only when the profile is
`approved` (publish/terms/import) — a `draft`/`rejected` profile hides the import
panel and blocks publication. \*\* moderators never moderate their own supplier
organization.

UI guards are UX only. The same rules are enforced by RLS policies, revoked grants
and the RPC object checks.

## 3. Moderator checklist (synthetic data)

1. Sign in as the synthetic supplier owner, create the profile, confirm the state
   is `draft` and the organization is not visible to a synthetic buyer.
2. Create/import draft catalog data as the supplier (import only once `pending`).
3. Submit for review; confirm the state is `pending` and the submit button is gone.
4. Sign in as the synthetic moderator; confirm the profile appears in the pending
   queue (`list_pending_supplier_profiles`) exactly once.
5. Reject with a reason; as the supplier confirm «Отклонена», the reason is shown
   beside the resubmit button, and resubmission creates a **new** submission row.
   As the moderator, confirm a decision that names the old application fails with
   `application_changed` and leaves the resubmission pending (then decide the new
   application).
6. Approve; confirm the supplier can publish offers and buyers see only published
   offers of approved suppliers.
7. Negative checks: a foreign supplier id, a buyer guessed id and a non-member
   submission all fail without revealing the foreign object; a second submit while
   `pending` fails; a supplier cannot record its own decision.

The pgTAP suite `supabase/tests/supplier_onboarding.test.sql` automates these steps
plus the closure/pseudonymization case.

## 4. What this is not

- Not a legal, tax, licensing, food-safety or quality verification of any company.
- `approved` means "a trusted local moderator reviewed the local profile fields";
  the UI copy says the status is local and cannot be self-assigned, and moderation
  decisions are local prototype events.
- No KYC, document upload, registry lookup, sanctions screening or contract signing
  exists in this slice.
- No real supplier is registered, invited or contacted. Fixtures are synthetic.

## 5. Pilot supplier outreach (owner action — pending)

The roadmap asks to "prepare documents and attract pilot suppliers". In a
local-only prototype the repository side is ready; the outreach itself is an
operational step for the owner and is **not performed** here. The reversible plan:

1. Prepare a one-page synthetic demo brief and the local checklist in section 3.
2. Pick candidates from the owner's network (Almaty, packed groceries and
   non-alcoholic drinks per `PILOT-01`), without promising orders or payments.
3. Ask each candidate for explicit written interest and a synthetic catalog sample;
   store only synthetic data in the repository.
4. Only after the hosted/staging decision (currently descoped to local) and the
   legal review (`LEGAL-01`) move to real documents and real contacts.

## 6. Evidence

Local, synthetic data only:

- `npx supabase test db` — all pgTAP files pass, including 32 onboarding assertions.
- `npm run verify:full` — format, lint, typecheck, unit tests, build.
- `npm run e2e:ci` — desktop + mobile against the local mock-Supabase build.

## 7. Rollback

Revert the lifecycle migration and its tests in one PR. `draft` becomes an invalid
status, so existing drafts would have to be moved to `pending` before reverting;
the submission history table is additive and can be dropped without touching
catalog or order data.
