# PILOT-02 (повторный прогон) — evidence pack на уровне `local / ephemeral CI`

**Задача.** Собрать свежий evidence pack на одном кандидатном SHA после
`UI-POLISH-01`, `LOC-01` и `DESIGN-ACCEPT-02` и закрыть все 7 gates на уровне
`local / ephemeral CI` (локальный Supabase стек, loopback preview, ephemeral CI,
детерминированная локальная сверка `PaymentGateway`). Предыдущий прогон —
[pilot-02-pack.md](pilot-02-pack.md) (PR #107, `06a725f`, 4/7 PASS на прежних
staging-критериях).

**Критерий.** В соответствии с [журналом решений](blocker-decision-briefs.md#готовность-и-запуск--pilot-02--pilot-env-01--pilot-exec-01--launch-01)
Product Ready проверяется на уровне `local / ephemeral CI`. Hosted-среда
(`PILOT-ENV-01`), живой пилот (`PILOT-EXEC-01`) и production rollout
(`LAUNCH-01`) находятся **вне** критерия Product Ready и требуют отдельных
решений и доступов владельца.

| Параметр | Значение                                                                        |
| -------- | ------------------------------------------------------------------------------- |
| Ветка    | `task/pilot-02-rerun-2026-12-05`                                                |
| База     | `5a28cb4` (integration `feat/horeca-unified-delivery-2026-11-24`)               |
| Кандидат | `5a28cb4` (рабочее дерево чистое; все продуктовые коммиты включены)             |
| Среда    | local: локальный Supabase стек, loopback preview `127.0.0.1:4173`, ephemeral CI |
| Данные   | синтетические seed/fixtures; hosted-провайдеров, реальных пользователей нет     |

## 1. Gate-by-gate

| #   | Gate (из §«Определение Product Ready») | Вердикт                           | Что доказано и где                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | -------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Основной сайт                          | **PASS** (local)                  | Публичные маршруты, гостевой header, честные границы, приватные страницы не раскрываются — `e2e/site-flow.spec.ts`, `e2e/redesign-flow.spec.ts`, свежий `e2e:ci` (133 passed); визуальная приёмка — [design-acceptance-02-2026-12-05.md](design/design-acceptance-02-2026-12-05.md).                                                                                                                                                                                                                                                                   |
| 2   | Покупатель                             | **PASS** (local)                  | Tenant и локация, две поставщицкие ветви, свежесть/условия, один запрос, приёмка/отклонение, «запрос ≠ заказ/оплата», идемпотентность, stale/unknown причина, чужой ID — `e2e/buyer-flow.spec.ts`, `e2e/draft-cart-review.spec.ts`, `e2e/negative-regression.spec.ts`; pgTAP `buyer_*.test.sql`, `tenant_catalog_rls.test.sql`, `workflow_negative_security.test.sql` (730 tests).                                                                                                                                                                     |
| 3   | Поставщик                              | **PASS** (local)                  | Профиль и ручная модерация, валидные офферы с единицами и ценой, только свои подзаказы, частичное исполнение, невалидный импорт/просрочка/конфликт версии/чужая ветка — `e2e/supplier-catalog-import.spec.ts`, `e2e/account-management.spec.ts`, `e2e/negative-regression.spec.ts`; pgTAP `supplier_*.test.sql`, `catalog_offer_versioned_terms.test.sql`, `platform_moderation.test.sql`.                                                                                                                                                             |
| 4   | Админ-панель                           | **PASS** (local, mocked Supabase) | Очередь модерации, локальные кейсы поддержки, решения/компенсации с причиной и append-only следом, безопасный отказ обычным ролям, read-only admin, наблюдаемость и уведомления — `e2e/redesign-flow.spec.ts`, pgTAP `support_cases.test.sql`, `platform_moderation.test.sql`, `ops_notify.test.sql`; визуальная приёмка `/admin/cases` и `/admin/health` — [design-acceptance-02-2026-12-05.md](design/design-acceptance-02-2026-12-05.md).                                                                                                           |
| 5   | Общий UX                               | **PASS** (local)                  | Дизайн четырёх поверхностей по спецификации и прототипу; axe WCAG 2.1 A/AA и reflow 320–1440 + 200% zoom зелёные на desktop+mobile в `e2e:ci`; **LOC-01 закрыт**: реальный казахский каталог без алиаса `kk: ru`, parity 0/0, переключатель языка, `e2e/locale-switch.spec.ts` (включая axe на `kk`); свежий screen-reader прогон (Orca 48.1 + Firefox, 4 поверхности, 4/4 passed, транскрипты — [docs/a11y/transcripts/2026-12-05](a11y/transcripts/2026-12-05)); визуальная приёмка — [DESIGN-ACCEPT-02](design/design-acceptance-02-2026-12-05.md). |
| 6   | Данные и операции                      | **PASS** (local / ephemeral CI)   | Privacy/export/closure/opt-out, tenant isolation, support/alert rehearsal, delivery/exception rehearsal, abuse-лимиты, in-app notifications без внешнего провайдера; **детерминированная локальная финансовая сверка** `PaymentGateway`/`FIN-01` в целых minor units (`src/domain/payment.test.ts`, `src/domain/finance.test.ts`), сверка с реальным провайдером и hosted staging — вне критерия Product Ready. Backup/restore: [rel-backup-01-pack.md](rel-backup-01-pack.md), rehearsal `498a3d9dc745`.                                              |
| 7   | Воспроизводимый release                | **PASS** (local / ephemeral CI)   | `verify:full` (format → lint → typecheck → coverage → build) зелёный, чистая установка и миграции проверены в release rehearsal, атомарный rollback + forward-fix, restore, PostgREST/concurrency smoke, artifact smoke, финальный reset + pgTAP; push-event CI на кандидате зелёный (§6). Hosted staging smoke отсутствует сознательно и вне критерия.                                                                                                                                                                                                |

Итог: **7/7 PASS** на уровне `local / ephemeral CI`.

## 2. Сквозной сценарий (site → buyer → supplier → admin)

Сценарий прогнан в mocked-Supabase сборке (`npm run e2e:ci`) на синтетических
участниках; это local-эквивалент staging smoke.

| Поверхность | Проверенный сквозной путь                                                                                                                                                             | Спецификация                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Сайт        | Гость открывает `/` и `/for-suppliers`, понимает назначение и честные границы, переходит ко входу; приватные маршруты не раскрываются.                                                | `e2e/site-flow.spec.ts`, `e2e/redesign-flow.spec.ts`                    |
| Покупатель  | Вход в свой tenant → выбор локации → позиции двух поставщиков → проверка (свежесть/условия/зоны) → один запрос → изменение поставщика → приёмка/отклонение → повтор не создаёт дубль. | `e2e/buyer-flow.spec.ts`, `e2e/draft-cart-review.spec.ts`               |
| Поставщик   | Профиль → ручная модерация → публикация валидных офферов → только свои подзаказы → ответ/частичное исполнение → невалидный импорт блокируется.                                        | `e2e/supplier-catalog-import.spec.ts`, `e2e/account-management.spec.ts` |
| Админ       | Доверенная роль видит очередь, разбирает кейс поддержки с причиной, компенсирует, оставляет append-only след; обычная роль получает безопасный отказ.                                 | `e2e/redesign-flow.spec.ts`, pgTAP `support_cases.test.sql`             |

## 3. Исключения, stale и tenant-negative

| Класс                       | Проверка                                                                                              | Источник                                                                                                                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Stale / changed price terms | Submit блокируется точной причиной, без ложного «успеха»; повтор идемпотентен.                        | `e2e/buyer-flow.spec.ts`, `e2e/negative-regression.spec.ts`, `e2e/draft-cart-review.spec.ts`, pgTAP `catalog_offer_versioned_terms.test.sql` |
| Unknown zone coverage       | Ветвь удерживается с typed `coverage_unknown`; соседние ветви не затронуты.                           | `e2e/buyer-flow.spec.ts`, `src/domain/deliveryRehearsal.test.ts`                                                                             |
| Чужой tenant / угаданный ID | Возвращается безопасный not-found/forbidden, чужой объект не раскрывается.                            | `e2e/buyer-flow.spec.ts`, `e2e/negative-regression.spec.ts`, pgTAP `tenant_catalog_rls.test.sql`, `workflow_negative_security.test.sql`      |
| Версия/конфликт             | Устаревшая `expectedVersion` отклоняется, а не перезаписывает; CSV-лимиты и повтор не создают дублей. | pgTAP `abuse_limits.test.sql`, `catalog_offer_versioned_terms.test.sql`, `supplier_suborder_workflow.test.sql`                               |
| Частичное исполнение/отмена | Одна ветвь отменяется/исполняется, остальные сохраняют статус.                                        | `e2e/buyer-flow.spec.ts`, `src/domain/deliveryRehearsal.test.ts`                                                                             |
| Подделка заголовков языка   | Кириллица/kk не влияет на права; account-путь помечен `lang="ru"` при `kk`-демо.                      | `e2e/locale-switch.spec.ts`                                                                                                                  |

## 4. Платежи: детерминированная локальная сверка

- Сменный `PaymentGateway` (`charge`/`refund`), integer KZT `Money`,
  `idempotencyKey` + `expectedVersion`, компенсирующий возврат и typed
  `PaymentError` — `src/domain/payment.test.ts` (5 тестов).
- `FIN-01` settlement: gross/commission/tax/delivery/supplierPayout/buyerTotal
  в целых minor units, half-up по bps без float, компенсирующее сторно вместо
  правки истории, сверка expected/actual — `src/domain/finance.test.ts` (6).
- **Граница:** это локальный детерминированный mock, **не** sandbox-провайдер.
  Провайдер, merchant onboarding, sandbox-ключи, подписи вебхуков и сверка с
  реальным провайдером — вне критерия Product Ready (`PILOT-ENV-01`).

## 5. Восстановление и операции

| Проверка               | Результат                                                                                                                                                     | Источник                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Backup/restore         | `pg_dump` схем `public`+`private`, восстановление в изолированную БД, 32 таблицы, 95 policies, 576 grant-записей, контрольные строки целы, RTO 3 s из 30 мин. | `scripts/supabase-backup-restore-rehearsal.mjs`, [rel-backup-01-pack.md](rel-backup-01-pack.md)                  |
| Release rehearsal      | Чистая установка, upgrade 17+2 миграций, атомарный rollback + forward-fix, restore, PostgREST/concurrency, artifact smoke, финальный reset + pgTAP.           | run `498a3d9dc745`, [rehearsal-498a3d9dc745.json](stage-02/rehearsal-498a3d9dc745.json)                          |
| Наблюдаемость/алерты   | Локальные health/readiness, redacted-журнал, правила алертов; `/admin/health` под доверенной ролью.                                                           | [rel-obs-01-pack.md](rel-obs-01-pack.md), DESIGN-ACCEPT-02                                                       |
| Abuse-лимиты           | Rate/quota на submit/reorder/CSV, typed `rate_limited`, повтор без дублей.                                                                                    | [rel-abuse-01-pack.md](rel-abuse-01-pack.md)                                                                     |
| Support / notify       | Локальная очередь кейсов и in-app inbox/outbox без внешнего провайдера.                                                                                       | [ops-support-01-pack.md](ops-support-01-pack.md), [ops-notify-01-pack.md](ops-notify-01-pack.md)                 |
| Privacy/export/closure | PII стерты/обезличены, вход отключается, история остаётся на стабильном uuid; кнопка закрытия требует причину и `ЗАКРЫТЬ`.                                    | [privacy-01-data-inventory.md](privacy-01-data-inventory.md), pgTAP `account_privacy.test.sql`, DESIGN-ACCEPT-02 |

## 6. Свежие гейты на кандидате `5a28cb4`

| Гейт                                                                 | Результат                                                                                                                                |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify:full` (format → lint → typecheck → coverage → build) | PASS; **684 unit-теста**, coverage 85.4% stmts / 78.93% branch / 93.56% funcs / 88.98% lines; 0 errors (2 прежних fast-refresh warnings) |
| `npm run e2e:ci` (mock Supabase build, desktop + mobile)             | PASS; **133 passed, 13 skipped**                                                                                                         |
| `npm run e2e` (demo build, desktop + mobile)                         | PASS; **61 passed, 85 skipped** (mock-only admin и дубль reflow в mobile)                                                                |
| `npx supabase db reset && npx supabase test db` (local stack)        | PASS; **15 файлов, 730 тестов**                                                                                                          |
| `scripts/supabase-import-postgrest-smoke.mjs`                        | PASS; grants, staging denial, tenant RLS, гонка двух preview с одним SKU                                                                 |
| `scripts/supabase-buyer-request-concurrency-smoke.mjs`               | PASS; один запрос из конкурентных submit, один success из competing accept/reject на `expectedVersion 1`                                 |
| `scripts/supabase-backup-restore-rehearsal.mjs`                      | PASS; 32 таблицы, 95 policies, 576 grants, контрольные строки целы, RTO 3 s                                                              |
| `npm run rehearse:release` (STAGE-02, run `498a3d9dc745`)            | PASS; все 7 фаз (см. §5)                                                                                                                 |
| `node scripts/a11y-screenreader-run.mjs` (Orca 48.1 + Firefox)       | PASS; 4 поверхности, 4/4, 200% zoom без overflow; транскрипты — [docs/a11y/transcripts/2026-12-05](a11y/transcripts/2026-12-05)          |

## 7. GitHub CI: событие `push` для SHA кандидата

По правилу `PILOT-02` доказательством служат прогоны события **`push`** для SHA
кандидата. Результаты `pull_request` записаны отдельно и **не** используются как
доказательство проверок на SHA кандидата.

| Workflow события `push`       | Run                                                                                                              | Результат   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------- |
| CI (lint/typecheck/unit/E2E)  | [run 47551703995](https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/47551703995) (`push`, `5a28cb4`) | **success** |
| Local Supabase database tests | [run 47551703923](https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/47551703923) (`push`, `5a28cb4`) | **success** |

`5a28cb4` (`5a28cb4de74064717e0d1fef2eb0e8eea2fe1117`) — коммит кандидата,
содержащий весь продуктовый/тестовый код. Последующий коммит этой ветки —
**docs-only**: он дописывает пакет, транскрипты и ссылки на прогоны CI, а
`git diff <candidate>..<docs-commit> -- src tests e2e supabase scripts package.json`
пуст, поэтому проверенный кандидат не меняется.

## 8. Verdict

**Product Ready (local / ephemeral CI).** Кандидат `5a28cb4` проходит **7 из 7**
gates на уровне локального Supabase стека, loopback preview и ephemeral CI:
сайт, покупатель, поставщик, админ-панель, общий UX (с реальным `kk` и
axe/reflow/keyboard/screen-reader прогоном), данные и операции (включая
детерминированную локальную сверку платежей, privacy/export/closure и
backup/restore) и воспроизводимый release (verify:full, миграции,
rollback/forward-fix, restore, artifact smoke, pgTAP, push-event CI).

Вердикт **не** является разрешением на live, реальные расчёты, поставки или
публичный запуск. Hosted-среда, sandbox-провайдер, реальные пользователи и
подписанты — `PILOT-ENV-01` / `PILOT-EXEC-01` / `LAUNCH-01`, вне критерия
Product Ready.

## 9. Честные ограничения

- Только **local / ephemeral CI** на синтетических данных; hosted-провайдеры,
  внешний мониторинг, off-site бэкапы и production RPO/RTO не проверялись.
- Admin-контур проверен на **local mocked Supabase**; реальные организации не
  затрагивались.
- Платежи — детерминированный локальный mock, не провайдер; живая финансовая
  сверка не выполнялась.
- Screen-reader — агентский прогон Orca 48.1 + Firefox на Linux (речь из
  debug-лога), не живой слушатель и не NVDA/JAWS/VoiceOver; ручной sign-off
  реального пользователя остаётся за человеком.
- Казахский текст — рабочий перевод с parity 0/0 и axe/reflow на `kk`; вычитка
  носителем языка перед живым пилотом всё ещё обязательна.
- Визуальная приёмка — снимки на локальной mocked-Supabase сборке
  ([DESIGN-ACCEPT-02](design/design-acceptance-02-2026-12-05.md)); они не
  доказывают поведение hosted-среды.
