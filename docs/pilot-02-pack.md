# PILOT-02 — evidence pack кандидата (local / ephemeral CI)

Пакет задачи roadmap **18 · PILOT-02**. Собран на **одном зафиксированном SHA**
кандидата, по каждому gate ниже — PASS/FAIL, дата, исполнитель, среда и ссылка
на результат.

**Уровень доказательств — `local / ephemeral CI`.** Hosted staging, pilot и
production отсутствуют (hosted Supabase descoped решением владельца, см.
[blocker-decision-briefs.md](blocker-decision-briefs.md) и guard PR #70), поэтому
каждый «staging»-шаг ниже заявлен как local-эквивалент: локальный Supabase стек,
loopback preview и ephemeral CI на синтетических данных. Это **не** доказательство
реального спроса, законности, живых расчётов, поставок, hosted-провайдеров или
production RPO/RTO.

| Параметр        | Значение                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------- |
| Кандидат (SHA)  | `06a725f` (full `06a725fcec3db4e00a1f70a91636a91167f9126e`; ветка `task/pilot-02-2026-12-05`, base `c918cbe`) |
| База интеграции | `c918cbe` (`feat/horeca-unified-delivery-2026-11-24`, после merge PR #105 и #106)                             |
| Дата            | 2026-12-05                                                                                                    |
| Исполнитель     | агент OpenCode (автономно по [AGENTS.md](../AGENTS.md) и правилу push-evidence)                               |
| Среда           | **local** Supabase стек + loopback preview + **ephemeral CI**; синтетические данные; внешних вызовов нет      |
| Участники       | синтетические (`src/domain/pilot.ts`, `PILOT_BASELINE`); реальные контакты, компании и платежи не затронуты   |

## 1. Gate-by-gate

| #   | Gate (из §«Определение Product Ready») | Вердикт                           | Что доказано и где                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | -------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Основной сайт                          | **PASS** (local)                  | Публичные маршруты, гость на desktop/mobile, честные границы, приватные страницы не раскрываются — `e2e/site-flow.spec.ts`, `e2e/redesign-flow.spec.ts` (landing/CTA/roles), свежий `e2e:ci`; визуальная приёмка — [design-acceptance-2026-12-02.md](design/design-acceptance-2026-12-02.md).                                                                                                                                                                                           |
| 2   | Покупатель                             | **PASS** (local)                  | Tenant, локация, две поставщицкие ветви, свежесть/условия, один запрос, приёмка/отклонение, «запрос ≠ заказ/оплата», идемпотентность, stale/unknown причина, чужой ID — `e2e/buyer-flow.spec.ts`, `e2e/draft-cart-review.spec.ts`, `e2e/negative-regression.spec.ts`; границы — pgTAP `buyer_*.test.sql`, `tenant_catalog_rls.test.sql`, `workflow_negative_security.test.sql`.                                                                                                         |
| 3   | Поставщик                              | **PASS** (local)                  | Профиль и ручная модерация, валидные офферы с единицами/ценой, только свои подзаказы, частичное исполнение, невалидный импорт/просрочка/конфликт версии/чужая ветка — `e2e/supplier-catalog-import.spec.ts`, `e2e/account-management.spec.ts`, `e2e/negative-regression.spec.ts`; pgTAP `supplier_*.test.sql`, `catalog_offer_versioned_terms.test.sql`, `platform_moderation.test.sql`. Пакет — [sup-onboard-01-pack.md](sup-onboard-01-pack.md).                                      |
| 4   | Админ-панель                           | **PASS** (local, mocked Supabase) | Очередь модерации, локальные кейсы поддержки, решения/компенсации с причиной и append-only следом, отказ обычным ролям на границе, read-only admin — `e2e/redesign-flow.spec.ts` (moderator queue, read-only admin, observability, notify), pgTAP `support_cases.test.sql`, `platform_moderation.test.sql`, `ops_notify.test.sql`. Пакеты — [ops-support-01-pack.md](ops-support-01-pack.md), [ops-notify-01-pack.md](ops-notify-01-pack.md), [rel-obs-01-pack.md](rel-obs-01-pack.md). |
| 5   | Общий UX                               | **FAIL**                          | Дизайн четырёх поверхностей, axe, reflow, keyboard и реальный screen reader (Orca) — PASS локально; но **LOC-01 открыт**: `MESSAGES.kk` — алиас `ru`, реального казахского нет (§6). Пропущенная kk-проверка = не PASS.                                                                                                                                                                                                                                                                 |
| 6   | Данные и операции                      | **FAIL**                          | Privacy/export/closure/opt-out, tenant isolation, support/alert rehearsal, delivery/exception rehearsal — PASS локально; но **«финансовая сверка sandbox»** и **staging smoke** не доказаны: платёжный адаптер — только локальный in-memory mock ([pay-01-adapter.md](pay-01-adapter.md)), sandbox-провайдера и hosted-staging нет. Живые расчёты — PILOT-ENV-01.                                                                                                                       |
| 7   | Воспроизводимый release                | **FAIL**                          | Зелёные CI и команды AGENTS.md, чистая установка, миграции, rollback/forward-fix, restore/recovery и artifact smoke — PASS локально ([stage-02-pack.md](stage-02-pack.md), run `028ce4c0a541`); но **smoke на staging** невыполним: staging отсутствует. Это не production recovery.                                                                                                                                                                                                    |

Итог: **4 PASS (local) + 3 FAIL**. См. §8.

## 2. Сквозной сценарий (site → buyer → supplier → admin)

Сценарий прогнан в mocked-Supabase сборке (`npm run e2e:ci`, ephemeral CI) на
синтетических участниках; это local-эквивалент staging smoke.

| Поверхность | Проверенный сквозной путь                                                                                                                                                             | Спецификация                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Сайт        | Гость открывает `/` и `/for-suppliers`, понимает назначение и честные границы, переходит ко входу; приватные маршруты не раскрываются.                                                | `e2e/site-flow.spec.ts`, `e2e/redesign-flow.spec.ts`                    |
| Покупатель  | Вход в свой tenant → выбор локации → позиции двух поставщиков → проверка (свежесть/условия/зоны) → один запрос → изменение поставщика → приёмка/отклонение → повтор не создаёт дубль. | `e2e/buyer-flow.spec.ts`, `e2e/draft-cart-review.spec.ts`               |
| Поставщик   | Профиль → ручная модерация → публикация валидных офферов → только свои подзаказы → ответ/частичное исполнение → невалидный импорт блокируется.                                        | `e2e/supplier-catalog-import.spec.ts`, `e2e/account-management.spec.ts` |
| Админ       | Доверенная роль видит очередь, разбирает кейс поддержки с причиной, компенсирует, оставляет append-only след; обычная роль получает безопасный отказ.                                 | `e2e/redesign-flow.spec.ts`, pgTAP `support_cases.test.sql`             |

## 3. Исключения, stale и tenant-negative

| Класс                       | Проверка                                                                                              | Источник                                                                                                                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Stale / changed price terms | Submit блокируется точной причиной, без ложного «успеха»; повтор — идемпотентен.                      | `e2e/buyer-flow.spec.ts`, `e2e/negative-regression.spec.ts`, `e2e/draft-cart-review.spec.ts`, pgTAP `catalog_offer_versioned_terms.test.sql` |
| Unknown zone coverage       | Ветвь удерживается с typed `coverage_unknown`; соседние ветви не затронуты.                           | `e2e/buyer-flow.spec.ts`, `src/domain/deliveryRehearsal.test.ts`                                                                             |
| Чужой tenant / угаданный ID | Возвращается безопасный not-found/forbidden, чужой объект не раскрывается.                            | `e2e/buyer-flow.spec.ts`, `e2e/negative-regression.spec.ts`, pgTAP `tenant_catalog_rls.test.sql`, `workflow_negative_security.test.sql`      |
| Версия/конфликт             | Устаревшая `expectedVersion` отклоняется, а не перезаписывает; CSV-лимиты и повтор не создают дублей. | pgTAP `abuse_limits.test.sql`, `catalog_offer_versioned_terms.test.sql`, `supplier_suborder_workflow.test.sql`                               |
| Частичное исполнение/отмена | Одна ветвь отменяется/исполняется, остальные сохраняют статус.                                        | `e2e/buyer-flow.spec.ts`, `src/domain/deliveryRehearsal.test.ts`                                                                             |

## 4. Sandbox-платежи

- Реализован сменный `PaymentGateway` с `charge`/`refund`, integer KZT `Money`,
  `idempotencyKey` + `expectedVersion`, компенсирующим возвратом и typed
  `PaymentError`. Тесты — `src/domain/payment.test.ts` (5).
- **Граница:** это детерминированный локальный in-memory gateway, **не**
  sandbox-провайдер. Провайдер, merchant onboarding, sandbox-ключи, подписи
  вебхуков и сверка с реальным провайдером не подключены; см.
  [pay-01-adapter.md](pay-01-adapter.md). Поэтому часть gate «Данные и операции»
  про финансовую сверку — **не доказана** (зависимость PILOT-ENV-01).

## 5. Восстановление и операции

| Проверка               | Результат                                                                                                                                           | Источник                                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Backup/restore         | Снимок `public`+`private`, сверка таблиц/строк/RLS/grants/контрольных строк, RTO в бюджете 30 мин.                                                  | [rel-backup-01-pack.md](rel-backup-01-pack.md)                                                            |
| Release rehearsal      | Чистая установка, upgrade 17+2 миграций, атомарный rollback + forward-fix, restore, PostgREST/concurrency, artifact smoke, финальный reset + pgTAP. | [stage-02-pack.md](stage-02-pack.md), [rehearsal-028ce4c0a541.json](stage-02/rehearsal-028ce4c0a541.json) |
| Наблюдаемость/алерты   | Локальные health/readiness, redacted-журнал, правила алертов; `/admin/health` под доверенной ролью.                                                 | [rel-obs-01-pack.md](rel-obs-01-pack.md)                                                                  |
| Abuse-лимиты           | Rate/quota на submit/reorder/CSV, typed `rate_limited`, повтор без дублей.                                                                          | [rel-abuse-01-pack.md](rel-abuse-01-pack.md)                                                              |
| Support / notify       | Локальная очередь кейсов и in-app inbox/outbox без внешнего провайдера.                                                                             | [ops-support-01-pack.md](ops-support-01-pack.md), [ops-notify-01-pack.md](ops-notify-01-pack.md)          |
| Privacy/export/closure | PII стерты/обезличены, вход отключается, история остаётся на стабильном uuid.                                                                       | [privacy-01-data-inventory.md](privacy-01-data-inventory.md), pgTAP `account_privacy.test.sql`            |

## 6. Повторная проверка LOC-01 (перед PILOT-02)

`src/app/i18n.ts:1002` — `kk: ru`. Казахская локаль **является алиасом
русской**; реального перевода и переключения критического пути на `kk` нет.

- Строки критического пути на `kk` не проверялись и не заявляются готовыми.
- Это осознанно **FAIL**, а не «частично»: подстановка русского вместо
  казахского — ровно тот дефект, который gate запрещает.
- Внешняя зависимость: реальный казахский перевод (носитель языка / переводчик)
  и последующая приёмка строк на всех четырёх поверхностях. Агент не подменяет
  перевод машинной подстановкой.

## 7. Свежие локальные гейты на кандидате

| Гейт                                                                 | Результат (candidate `06a725f`)                                                                                |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `npm run verify:full` (format → lint → typecheck → coverage → build) | PASS; 656 unit-тестов, coverage 85.36% stmts; 0 errors (2 pre-existing `react-refresh` warnings в `store.tsx`) |
| `npm run e2e:ci` (mock Supabase build, desktop + mobile)             | PASS; **121 passed, 13 skipped**                                                                               |
| `npx supabase test db` (local stack, 19 миграций)                    | PASS; **15 файлов, 730 тестов**                                                                                |
| `npm run rehearse:release` (STAGE-02, run `028ce4c0a541`)            | PASS; все 7 фаз (см. §5)                                                                                       |

Axe (WCAG 2.1 A/AA) и reflow входят в `e2e:ci` на desktop+mobile. Ручной
screen-reader прогон (Orca + Firefox) зафиксирован на `fe60f5b`; между
`fe60f5b` и кандидатом **нет изменений в `src/`** (`git diff --stat fe60f5b..HEAD
-- src` пуст), поэтому доказательство описывает тот же собранный UI. Пакет —
[a11y-manual-01-pack.md](a11y-manual-01-pack.md).

## 8. GitHub CI: push-событие для SHA кандидата

По правилу `PILOT-02` доказательством служат прогоны события **`push`** для SHA
кандидата. Результаты `pull_request` записаны отдельно и **не** используются как
доказательство проверок на SHA кандидата.

| Workflow события `push`       | Run                                                                                             | Результат |
| ----------------------------- | ----------------------------------------------------------------------------------------------- | --------- |
| CI (lint/typecheck/unit/E2E)  | [06a725f · CI](https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/47503525656)       | success   |
| Local Supabase database tests | [06a725f · Supabase](https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/47503525751) | success   |

`06a725f` (`06a725fcec3db4e00a1f70a91636a91167f9126e`) — коммит кандидата, содержащий весь продуктовый/тестовый
код и этот пакет. После push в `task/pilot-02-2026-12-05` оба прогона события
`push` завершились успешно. Последующий коммит ветки — **docs-only**: он
дописывает только эти ссылки и SHA, а `git diff <candidate>..<docs-commit> --
src tests e2e supabase scripts package.json` пуст, поэтому проверенный кандидат
не меняется. Результаты события `pull_request` (синтетический merge-коммит)
записаны в описании PR отдельно и **не** используются как доказательство
проверок на SHA кандидата.

## 9. Verdict

**НЕ Product Ready (staging).** Кандидат проходит 4 из 7 gates на уровне
`local / ephemeral CI`, но два gate заблокированы отсутствием реального
окружения, а один — незакрытой задачей локализации:

- **Gate «Общий UX» — FAIL:** LOC-01 (реальный казахский перевод).
  Следующая агентская задача: **LOC-01** — получить и подключить реальный `kk`
  перевод, затем повторить локализационную проверку критического пути на всех
  четырёх поверхностях.
- **Gate «Данные и операции» — FAIL:** нет hosted staging и sandbox-провайдера
  для финансовой сверки. Следующая задача: **PILOT-ENV-01** — поднять отдельную
  среду с синтетическими участниками и sandbox-платежами, выполнить staging smoke
  и сверку.
- **Gate «Воспроизводимый release» — FAIL:** нет staging для smoke и для
  подтверждения recovery вне локального стека. Следующая задача: **PILOT-ENV-01**,
  затем повторный release rehearsal на этой среде.

Вердикт **не** является разрешением на live, реальные расчёты или поставки.
Живой пилот — `PILOT-EXEC-01`, выпуск — `LAUNCH-01`, оба требуют реальных
подписантов и среды.

## 10. Честные ограничения

- Только **local / ephemeral CI** на синтетических данных; hosted-провайдеры,
  внешний мониторинг, off-site бэкапы и production RPO/RTO не проверялись.
- Admin-контур проверен на **local mocked Supabase**; реальные организации не
  затрагивались.
- Sandbox-платежи — локальный mock, не провайдер; живая финансовая сверка не
  выполнялась.
- Screen-reader — агентский прогон одной пары (Orca + Firefox, Linux); не
  заменяет sign-off реального пользователя и не покрывает NVDA/JAWS/VoiceOver.
- Дизайн-снимки визуальной приёмки сделаны на более раннем HEAD
  ([design-acceptance-2026-12-02.md](design/design-acceptance-2026-12-02.md));
  экраны, добавленные позже (observability, notify, support, privacy), покрыты
  axe/reflow/keyboard в свежем `e2e:ci`, но не отдельной визуальной сверкой
  скриншотов.
