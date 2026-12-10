# SEC-PRIVACY-01 / ACC-DELETE-01 — data inventory, retention and policy draft

**Status:** local engineering slice, 2026-12-02. Environment: local Supabase stack and
synthetic fixtures only. This is **not** legal advice and **not** a published privacy
policy; it is the repository-side inventory that a KZ privacy review needs, plus the
reversible defaults the prototype implements.

**Code boundary:**
`supabase/migrations/20261202090000_account_privacy_export_and_closure.sql`,
`supabase/tests/account_privacy.test.sql`, `src/data/supabase/workspace.ts`,
`src/features/account/PrivacyPanel.tsx`.

## 1. What the local account path stores

| Record                                      | Where                                                                        | Purpose                                                      | Contains personal data                  | On account closure                                                               |
| ------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------- | -------------------------------------------------------------------------------- |
| Login identity (email, auth id, timestamps) | `auth.users`                                                                 | Sign-in, invitations by email                                | Yes                                     | Deleted when nothing references it; otherwise pseudonymized and sign-in disabled |
| Data-notice decisions                       | `private.data_notice_decisions`                                              | Proof of notice acknowledgement and optional contact consent | Yes (link to auth id)                   | Kept (append-only); the link is a stable pseudonymous uuid                       |
| Privacy audit events                        | `private.account_privacy_events`                                             | Export, closure, transfer, archive trail                     | Yes (link to auth id, free-text reason) | Kept (append-only), pseudonymous                                                 |
| Closure state                               | `private.account_privacy_states`                                             | Disabled/closed flag and deletion mode                       | Yes (link to auth id)                   | Kept keyed by stable uuid                                                        |
| Organizations, memberships                  | `public.organizations`, `public.organization_memberships`                    | Tenant and role boundary                                     | Yes (member link, org name)             | Memberships deleted; archived org keeps its row with a neutral name              |
| Buyer locations                             | `public.buyer_locations`                                                     | Delivery scope and request snapshot source                   | Yes (address)                           | Sole-owner org: name/address replaced with neutral placeholders                  |
| Saved lists, draft carts                    | `public.buyer_procurement_lists`, `public.buyer_draft_carts` (+ items)       | Repeat ordering                                              | Yes (author link)                       | Authors' lists and carts deleted, except a cart an immutable request points at   |
| Submitted requests                          | `public.buyer_procurement_requests` (+ lines)                                | Snapshot of a submitted procurement                          | Yes (author link)                       | Kept as immutable history with the stable pseudonymous uuid                      |
| Supplier catalog and imports                | `public.catalog_offers`, `public.supplier_catalog_imports`                   | Supplier data boundary                                       | Contact data only where entered         | Sole-owner org: offers unpublished; imports kept as history                      |
| Invitations                                 | `public.organization_invitations`                                            | Email-bound invites                                          | Yes (invitee email)                     | Invitations sent by the closing account or addressed to its email are deleted    |
| Workflow and moderation events              | `private.platform_supplier_suborder_*`, `private.platform_moderation_events` | Order work and platform decisions                            | Yes (actor link)                        | Kept as immutable history with the stable pseudonymous uuid                      |
| Supplier onboarding submissions             | `private.supplier_profile_submissions`                                       | Append-only log of profile review applications               | Yes (submitter link)                    | Kept as immutable history with the stable pseudonymous uuid                      |
| Support cases and events                    | `private.support_cases`, `private.support_case_events`                       | Local exception review, notes, status and corrections        | Yes (moderator link)                    | Kept as immutable history with the stable pseudonymous uuid                      |
| Local notification facts                    | `private.notification_events`                                                | Enqueue facts derived from workflow/moderation events        | Yes (tenant and object ids)             | Kept as immutable history; no payload beyond small non-sensitive scalars         |
| Local notification inbox                    | `private.notification_inbox`                                                 | Per-recipient in-app delivery and read state                 | Yes (recipient link, role)              | Kept; a closed account is skipped at enqueue and cannot read or mark its rows    |

Synthetic demo narratives in `src/data/seed.ts` are not personal data and never leave
the browser.

## 2. Implemented behaviour (local)

- **Notice + optional consent.** `record_data_notice_decision` appends a row with the
  notice version, an explicit acknowledgement and an optional contact consent. The
  latest row wins; older rows stay. Consent can be revoked by saving a new decision.
- **Export.** `export_my_data` returns one JSON document for the caller only: profile,
  memberships, locations, lists, draft carts, requests (including the location
  snapshot saved with each request), imports, invitations addressed to the caller
  email, and privacy events. Lists and carts are only included while the caller still
  belongs to that organization; invitations only when the account email is verified.
  Foreign memberships and foreign/invited emails are filtered by the definer
  function, and the pgTAP suite asserts their absence.
- **Closure.** `close_my_account(reason)` runs in one transaction:
  1. locks the caller's organization rows in id order, so a concurrent ownership
     transfer or archive either lands before the re-check or waits for the closure;
  2. refuses with `55000 ownership_transfer_required` when the caller owns an
     organization that still has other members (archived organizations included —
     ownership can be handed off without un-archiving);
  3. anonymizes a sole-owner organization whether it was archived by hand earlier or
     by this closure: neutral name, offers unpublished, supplier display name and
     buyer locations neutralized (unique per location), immutable rows kept;
  4. deletes the author's saved lists, unlinked draft carts and invitations;
  5. if immutable history references the login, pseudonymizes `auth.users`
     (`closed+<uuid>@deleted.invalid`, cleared tokens/metadata, `banned_until` +100
     years) and drops memberships/moderator grants; otherwise deletes the auth row;
  6. writes closure state and an append-only `account_closed` event with the stable
     uuid.
- **Transfer and archive.** `transfer_organization_ownership` moves the owner role to an
  existing active member and demotes the caller to admin; it also works for an archived
  organization and keeps the archive state. `archive_organization` stops publication and
  records the reason, without deleting history. A trigger rejects any transition of an
  offer to `is_published` while its supplier organization is archived, so archiving
  cannot be undone through a stale publish form.
- **Guard.** Every privacy RPC refuses a closed account (`42501 account_closed`), even
  when an old JWT is still in memory, and the organization insert policy refuses a
  closed account, so tenant access cannot be recreated with an old token. No client role
  has direct table grants on the private tables; the RPCs are `authenticated`-only and
  derive the actor from `auth.uid()`.
- **Local notifications.** A workflow or moderation event enqueues one immutable
  `notification_events` fact, deduped by tenant/event/object/version, and one inbox row
  per eligible recipient derived server-side from memberships. Informational kinds
  (`buyer_suborder.terms_accepted`, `supplier_suborder.terms_accepted`) are recorded as
  `consent_withheld` when the latest data-notice decision has no optional contact
  consent; operational kinds are never gated. A disabled/closed account is skipped at
  enqueue and cannot read or mark its rows. The caller sees only their own projection
  (`list_my_notifications`); the moderator delivery queue exposes the role, not the
  recipient user id and not the payload. Nothing is emailed, texted, pushed or
  messaged.

## 3. Retention defaults used by the prototype

These are reversible local defaults, not a legal position:

| Data                                   | Retention in the prototype                             |
| -------------------------------------- | ------------------------------------------------------ |
| Draft carts and saved lists            | Until the author deletes them or closes the account    |
| Submitted requests and workflow events | Kept as immutable history; no timer                    |
| Notice decisions and privacy audit     | Kept as append-only history; no timer                  |
| Closure state                          | Kept forever, keyed by stable uuid                     |
| Archived organization rows             | Kept; publication stopped                              |
| Synthetic test data                    | Ephemeral local database; reset by `supabase db reset` |

A production retention schedule (and any statutory minimum, e.g. tax/accounting
records) must be set by the operator with counsel. The local schema leaves room for a
future retention job; nothing here claims a live schedule.

## 4. Draft policy outline (RU, for review — not published)

1. **Оператор и контакты.** Кто оператор, как связаться, как подать обращение.
2. **Какие данные и зачем.** Таблица из §1 в пользовательской формулировке; отдельно
   обязательные (исполнение договора/вход) и необязательные (контакт по закупкам).
3. **Основание обработки.** Согласие на необязательный контакт; договор/закон — для
   обязательных записей. Согласие можно отозвать, сохранив новое решение.
4. **Кому передаются.** Локальный прототип никому не передаёт данные; для пилота
   перечислить обработчиков (хостинг, почта) и основания.
5. **Сроки хранения.** См. §3; указать, что неизменяемая история закупок хранится
   для подтверждения сделки, а не для маркетинга.
6. **Права субъекта.** Доступ/экспорт (JSON в кабинете), исправление через кабинет,
   отзыв согласия, закрытие аккаунта; сроки ответа — по применимому закону.
7. **Удаление и обезличивание.** Прямо объяснить: при наличии ссылок в неизменяемой
   истории аккаунт обезличивается, а не удаляется физически; без ссылок — удаляется.
8. **Безопасность и инциденты.** Кто отвечает, как фиксируются обращения и утечки;
   логи не содержат секретов, SQL и чужих идентификаторов.
9. **Дети/специальные категории.** B2B-сервис не предназначен для детей; специальные
   категории не собираются.
10. **Изменения политики.** Версия уведомления хранится в каждой записи решения.

## 5. Open questions for the KZ privacy review

1. Operator/processor split for the future hosted contour.
2. Whether the immutable procurement history is a lawful basis for retaining a
   pseudonymous identifier after closure, and for how long.
3. Statutory retention minimums that override deletion (tax/accounting).
4. Registration/notification duties and localization/transfer rules.
5. Breach notification procedure, register and deadlines.
6. Whether the optional contact consent needs a separate withdrawal UI beyond saving a
   new decision.

## 6. What the local tests prove — and do not prove

`supabase/tests/account_privacy.test.sql` (73 assertions) proves the local SQL boundary
on synthetic data: anon cannot execute the RPCs, private tables have no client grants,
the export contains only the caller's rows (and no records of organizations the caller
left), history is append-only, closure pseudonymizes a history-referenced login
(including a teammate-submitted cart) and deletes an unreferenced one, a shared or
manually archived organization requires a transfer first, closure anonymizes every
location of a manually archived sole-owner organization, a closed account cannot create
a new organization, and an archived organization cannot republish offers.

Unit/component tests (`src/data/supabase/privacy.test.ts`,
`src/features/account/PrivacyPanel.test.tsx`) prove the adapter and UI behaviour against
mocked RPCs. They do **not** prove legal validity, real retention, hosted behaviour or
real personal-data handling. No hosted project has been linked or migrated.
