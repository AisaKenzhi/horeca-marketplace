# QA evidence pack — негативные/регрессионные E2E (2026-11-30)

**Уровень доказательств: LOCAL.** Все результаты ниже получены в изолированной
worktree на синтетических данных, без сети, без hosted/staging/production и без
реальных заказов, платежей, доставок или сообщений. Это локальное доказательство
реализации, а не доказательство готовности пилота, юридической/технической
совместимости или работы внешних сервисов.

- Worktree: `/home/trojan2207alla/.hermes/cache/scratch/opencode/team-qa`
- Branch: `test/team-qa-2026-11-30`, base `930cdb798ad82276f1db394c08c10b4ef842fefc`
- Зона изменений: `e2e/**`, `docs/qa-report.md`. `src/**`, `supabase/**`,
  `docs/product-roadmap.md` не менялись.
- Push/merge/деплой не выполнялись по прямому запрету тимлида.

## Точные команды и результаты

| Команда                                            | Exit code | Результат                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci --no-audit --no-fund`                      | `0`       | 265 пакетов установлено, deprecated-warnings не блокируют                                                                                                                                                                                                                                   |
| `npm run verify:full` (финальный прогон)           | `0`       | format OK; lint 0 errors / 2 warnings (прежние Fast Refresh warnings в `src/app/store.tsx`); typecheck OK; `vitest` 32/32 файлов, **334/334 tests passed**, 0 failed, 0 skipped; coverage Stmts 84.03 %, Branches 76.4 %, Funcs 91.31 %, Lines 87.73 %; build OK (`vite build` 1.94–2.79 s) |
| `npm run e2e:ci` (финальный прогон)                | `0`       | **73 passed, 0 failed, 3 skipped** (desktop-chromium 36, mobile-chromium 37); локальный mock Supabase + local preview `http://127.0.0.1:4173`, Playwright Chromium desktop+mobile                                                                                                           |
| `npx prettier --check .` (в составе `verify:full`) | `0`       | All matched files use Prettier code style                                                                                                                                                                                                                                                   |

Полные логи финальных прогонов: `verify-full-qa.log`, `e2e-ci-qa.log` в каталоге
`/home/trojan2207alla/.hermes/cache/scratch/opencode/`.

### 3 пропущенных теста (не новые, не отключённые проверки)

Это исходные `test.skip` ветки, не изменения QA:

1. `e2e/account-flow.spec.ts:42` — desktop: «demo entry opens the isolated account
   route and explains missing local configuration» (нужен окружение без Supabase env).
2. `e2e/mobile-buyer-flow.spec.ts:346` — desktop: мобильный сценарий запускается
   только в проекте `mobile-chromium`.
3. `e2e/account-flow.spec.ts:42` — mobile: та же причина, что №1.

### История прогонов (честно, включая падения)

| Прогон                         | Exit code | Итог                             | Причина и исправление                                                                                                                                                               |
| ------------------------------ | --------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verify:full` №1               | `2`       | typecheck failed                 | TS4104: `readonly` массивы моков несовместимы с `unknown[]`. Исправлено типом `Record<string, readonly unknown[]>`, проверка сохранена.                                             |
| `e2e:ci` №1                    | `1`       | 67 passed / 6 failed / 3 skipped | 2 новых теста: несуществующая демо-персона и strict-mode на двух `role="alert"`; плюс 2 таймаута axe-скана (desktop+mobile). Исправлены ожидания и таймаут axe.                     |
| `e2e:ci` №2                    | `1`       | 71 passed / 2 failed / 3 skipped | Оставшийся тест предполагал, что у «Беты» есть подзаказ; на самом деле демо-линия удержана из-за `low_stock`. Ожидание заменено на честное пустое состояние + отсутствие чужого id. |
| `verify:full` №2 и `e2e:ci` №3 | `0`       | см. таблицу выше                 | Финальные зелёные прогоны.                                                                                                                                                          |

## Новые негативные/регрессионные сценарии

Файл `e2e/negative-regression.spec.ts` — 9 тестов × 2 проекта = 18 новых проверок
(база ветки: 55 passed / 3 skipped → финал: 73 passed / 3 skipped).

| Сценарий                                                                           | Что доказывает (LOCAL)                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `another buyer org never sees the first org's procurement or basket`               | Другой buyer-tenant видит пустой список закупок, не видит корзину/поставщиков первой организации; угаданный `procurement id` через client-side navigation даёт безопасное «не найдена или недоступна», без чужих titled/адресов. |
| `supplier workspace shows only its own suborder id`                                | Чужой id подзаказа «Альфы» отсутствует в кабинете «Беты»; пустой inbox заявлен честно.                                                                                                                                           |
| `stale price/availability and expired validity block submit without false success` | Устаревшие наблюдения (>24 ч) + истёкший `price_valid_until` дают явные причины, кнопка submit отключена, RPC `create_buyer_procurement_request` не вызывался, запрос не создан.                                                 |
| `changed offer version blocks submit before any request RPC`                       | Несовпадение версии `1 → 2` блокирует submit до вызова RPC, false success отсутствует.                                                                                                                                           |
| `a leaked foreign-org cart is flagged, not presented as sendable`                  | Смоделированная утечка строки чужой организации помечается `role="alert"`, кнопки отправки нет, запрос не создаётся.                                                                                                             |
| `empty catalog, saved lists and requests are stated honestly`                      | Пустой каталог, пустые списки, absence черновиков и запросов; никаких «отправляемых» состояний.                                                                                                                                  |
| `supplier inbox is scoped to its own org and does not leak foreign rows`           | RPC вызывается только с собственным org id; иностранный id не возвращает чужие строки; чужих данных в UI нет.                                                                                                                    |
| `retry after an ambiguous accept reuses the idempotency key and persists once`     | После потерянного ответа повтор использует тот же UUID key, `expectedVersion = 1`, состояние записано ровно один раз, в списке одна строка версии 2 (без дублирования).                                                          |
| `login error is announced, keeps focus on submit and fits a 320px viewport`        | Ошибка входа озвучивается через `role="alert"`, фокус возвращается на submit, формы укладываются в 320 px без горизонтального overflow.                                                                                          |

Дополнительно: в `e2e/accessibility.spec.ts` увеличен таймаут axe-скана с 30 s до
90 s (проверка WCAG 2.1 A/AA не отключена, добавлен комментарий причины).

## Ссылки на CI run'ы

**Для этой ветки CI run'ов нет: push и PR по инструкции тимлида не выполнялись.**
Ниже — последние известные из `docs/product-roadmap.md` зелёные run'ы
**базовой integration-ветки**; они не содержат новых QA-тестов и не заменяют
локальные результаты этого отчёта:

- Integration CI (CAT-OPS-01, SHA `625f27d`): <https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/46336557431>
- Ephemeral Supabase / pgTAP / PostgREST (там же): <https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/46336557433>
- Ранее зафиксированный полный gate на `6025e4d`: CI <https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/45522142097>, Supabase <https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/45522142029>
- Ранее зафиксированный accessibility-прогон на `3b26d65`: CI <https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/45733064404>, Supabase <https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/45733064403>

## Найденные дефекты и наблюдения

**Продуктовых дефектов в проверенных негативных путях не найдено:** все блокировки,
предупреждения и отказы проявились ожидаемо, ложного успеха не было.

Инфраструктурные/тестовые находки (все исправлены, проверки не отключались):

1. TS4104 в новом моке (`readonly` → mutable) — исправлено типом.
2. В демо-наборе нет персоны «Бета — оператор заказов»; корректная персона —
   «Бета — владелец витрины». Ожидание теста исправлено.
3. `getByRole("alert")` в карточке черновой корзины матчил два элемента
   (foreign-cart alert + общий warning); уточнён селектор по тексту.
4. Axe-gate на нагруженном локальном runner спорадически уходил за 30 s
   (39–44 s) на обоих проектах; таймаут увеличен до 90 s, сам assert сохранён.
5. Наблюдение (не дефект): демо-линия «Беты» удержана из-за `low_stock`, поэтому
   её inbox пуст — UI сообщает об этом честно.

## Явный NO-GO

**NO-GO для живого запуска / пилота / production по этому отчёту.** Зелёные локальные
прогоны доказывают только локальную реализацию на синтетических данных. Они НЕ
доказывают demand, юридическую/фискальную корректность, пищевую
безопасность, платёжную пригодность, работоспособность hosted Supabase, RLS и
внешних провайдеров и НЕ являются разрешением на deploy, реальные заказы,
платежи, доставку или уведомления.

## Не проверено (out of scope / BLOCKED)

- Screen reader (NVDA/JAWS/VoiceOver) — нет оператора и окружения; только axe +
  keyboard/reflow automation, полный accessibility sign-off не заявляется.
- Hosted Supabase, реальные RLS/grants/RPC на удалённом проекте, staging и
  production: не подключались, миграции не применялись.
- Реальные платежи, payouts, refunds, заказы, резервирование, тарифы, доставка,
  приёмка и внешние уведомления: не выполнялись и не эмулировались с реальными
  провайдерами.
- Другие браузеры/движки (Firefox, WebKit, Safari), реальные мобильные устройства,
  zoom > 200 %, обычные пользователи с реальными данными.
- Производительность/нагрузка, abuse/rate limits, мониторинг, backup/restore,
  security review, legal/accounting sign-off — отдельные заблокированные задачи
  roadmap.
- CI для этой ветки: не запускался (нет push/PR по инструкции).

Commit: `c2b9ddc8bc216c1b745ce6725df853e1822967ee` в ветке `test/team-qa-2026-11-30`
(base `930cdb7`). Push и merge не выполнялись.
