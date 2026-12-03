# DESIGN-ACCEPT-01 — приёмка четырёх поверхностей (local)

**Задача.** Собрать доказательства по
[§9.5–8 спецификации Product Ready](product-ready-design.md): визуальное сравнение
на ширинах спеки, desktop/mobile скриншоты, короткая запись UI-сценария,
семантическая проверка (layout, токены, тексты, identity, единицы, timestamps,
blocked reasons, точная ревизия), отдельные keyboard/axe/reflow проверки,
локальные гейты и recorded CI.

**Среда — только local.** Клиентская демо-сборка (`npm run build` без Supabase
env) и локальная mocked-Supabase сборка (`npm run e2e:ci`) на синтетических
данных. Ничего не развёрнуто на staging/pilot/production, hosted Supabase не
подключался, реальных заказов, оплат, возвратов, броней, доставок, сообщений,
регистраций и внешних запросов нет. Результаты ниже — это local/CI-доказательства
реализации, а не подтверждение спроса, юридической или коммерческой готовности.

| Параметр     | Значение                                                                  |
| ------------ | ------------------------------------------------------------------------- |
| Ветка        | `task/design-accept-01-2026-12-02`                                        |
| База         | `b635672` (integration `feat/horeca-unified-delivery-2026-11-24`)         |
| HEAD         | `6a4dbc5` (код, тесты, скрипты и снимки этой ветки)                       |
| Демо-сборка  | `index-DmEV_33m.js`, `assets/index-C4JBgOov.css`                          |
| Браузер      | Chromium (Playwright), desktop + mobile projects, `reducedMotion: reduce` |
| Данные       | синтетические seed-данные демо-пути; admin — локальные mock-строки        |
| Admin-контур | только local mocked Supabase (`VITE_SUPABASE_*=http://127.0.0.1:4173`)    |

## 1. Что именно проверялось

Четыре поверхности дизайн-постановки:

1. **Публичный сайт** — `/`, `/for-suppliers`, `/about`.
2. **Покупатель** — каталог, карточка предложения, корзина, проверка,
   подтверждение закупки, список закупок, списки, организация, команда,
   документы, уведомления, ревизия условий.
3. **Поставщик** — обзор, заявки, деталь подзаказа, каталог, редактирование
   предложения, импорт CSV, условия и зоны, профиль.
4. **Платформа** — демо-очередь оператора и журнал, честный no-contour гейт
   `/admin`, а также админ-разделы (`overview`, `organizations`, `catalog`,
   `requests`, `cases`, `gates`, `moderation`) в локальной mocked-Supabase
   сборке.

Не копировались из макета: designbar, page chooser, synthetic role jumps,
fixture ids/time, `innerHTML`-интерполяция, успешный «design bypass». Переходы
между ролями — это demo persona switch, а не авторизация; серверные полномочия
не расширены (RLS/grants/RPC не менялись).

## 2. UI-сценарий и запись

Короткая запись (local, Chromium 1280×800, synthetic data):
[`screenshots/acceptance/ui-flow-buyer.mp4`](screenshots/acceptance/ui-flow-buyer.mp4).

Сценарий записи:

1. Публичный лендинг → «Перейти в каталог».
2. Каталог → карточка предложения: продавец, SKU, единица продажи, MOQ/шаг,
   раздельные timestamped-наблюдения цены и наличия.
3. «Корзина»: явная точка получения, независимые группы поставщиков, у группы
   «Бета» — заблокированная отправка с точной причиной и неизвестной доставкой.
4. «Проверить закупку» → проверка по готовым группам, согласие по точным
   условиям, кнопка отправки заблокирована, пока есть blocked-группа.
5. «Отправить (демо)» → родительская закупка `proc-1` и независимые подзаказы;
   экран не выдаёт отправку за заказ, оплату или резерв.
6. Поставщик «Альфа» (оператор заказов) открывает свой подзаказ и предлагает
   новую редакцию (цена +100, причина).
7. Покупатель видит «Текущая редакция» / «Предложено · редакция», принимает
   именно эту редакцию → «Согласование: Подтверждено».

Скриншоты шагов — в матрице ниже: `revision-proposal`, `revision-accepted`,
`supplier-revision-sent`.

## 3. Матрица экранов и ширин

Все снимки — viewport-скриншоты локальной сборки; файлы лежат в
[`screenshots/acceptance/`](screenshots/acceptance/). `320` снят для узкого
spot-check набора, остальные экраны проверены измерением overflow на всех
ширинах. Для каждого экрана `documentElement.scrollWidth ≤ clientWidth` на
320/390/430/768/1024/1440 и на 640 (эквивалент окна 1280 при 200% zoom).

### Публичный сайт

| Hash            | Route            | 1440                                                  | 390                                                 | 320                                           |
| --------------- | ---------------- | ----------------------------------------------------- | --------------------------------------------------- | --------------------------------------------- |
| `home`          | `/`              | [1440](screenshots/acceptance/landing-1440.png)       | [390](screenshots/acceptance/landing-390.png)       | [320](screenshots/acceptance/landing-320.png) |
| `for-suppliers` | `/for-suppliers` | [1440](screenshots/acceptance/for-suppliers-1440.png) | [390](screenshots/acceptance/for-suppliers-390.png) | —                                             |

### Покупатель

| Hash                  | Route               | 1440                                                       | 390                                                      | 320                                                      |
| --------------------- | ------------------- | ---------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| `catalog`             | `/catalog`          | [1440](screenshots/acceptance/catalog-1440.png)            | [390](screenshots/acceptance/catalog-390.png)            | [320](screenshots/acceptance/catalog-320.png)            |
| `product`             | `/catalog/:offerId` | [1440](screenshots/acceptance/offer-detail-1440.png)       | [390](screenshots/acceptance/offer-detail-390.png)       | —                                                        |
| `basket`              | `/basket`           | [1440](screenshots/acceptance/basket-1440.png)             | [390](screenshots/acceptance/basket-390.png)             | [320](screenshots/acceptance/basket-320.png)             |
| `review`              | `/basket/review`    | [1440](screenshots/acceptance/basket-review-1440.png)      | [390](screenshots/acceptance/basket-review-390.png)      | [320](screenshots/acceptance/basket-review-320.png)      |
| `order`               | `/procurement/:id`  | [1440](screenshots/acceptance/procurement-detail-1440.png) | [390](screenshots/acceptance/procurement-detail-390.png) | [320](screenshots/acceptance/procurement-detail-320.png) |
| `revision` (proposal) | `/procurement/:id`  | [1440](screenshots/acceptance/revision-proposal-1440.png)  | [390](screenshots/acceptance/revision-proposal-390.png)  | [320](screenshots/acceptance/revision-proposal-320.png)  |
| `revision` (accepted) | `/procurement/:id`  | [1440](screenshots/acceptance/revision-accepted-1440.png)  | [390](screenshots/acceptance/revision-accepted-390.png)  | —                                                        |
| `orders`              | `/procurement`      | [1440](screenshots/acceptance/procurement-list-1440.png)   | [390](screenshots/acceptance/procurement-list-390.png)   | —                                                        |
| `lists`               | `/lists`            | [1440](screenshots/acceptance/lists-1440.png)              | [390](screenshots/acceptance/lists-390.png)              | —                                                        |
| `settings`            | `/settings`         | [1440](screenshots/acceptance/settings-1440.png)           | [390](screenshots/acceptance/settings-390.png)           | —                                                        |
| `team`                | `/team`             | [1440](screenshots/acceptance/team-1440.png)               | [390](screenshots/acceptance/team-390.png)               | —                                                        |
| `documents`           | `/documents`        | [1440](screenshots/acceptance/documents-1440.png)          | [390](screenshots/acceptance/documents-390.png)          | —                                                        |
| `notifications`       | `/notifications`    | [1440](screenshots/acceptance/notifications-1440.png)      | [390](screenshots/acceptance/notifications-390.png)      | —                                                        |

### Поставщик

| Hash               | Route                   | 1440                                                           | 390                                                          | 320                                                   |
| ------------------ | ----------------------- | -------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------- |
| `supplier`         | `/supplier`             | [1440](screenshots/acceptance/supplier-overview-1440.png)      | [390](screenshots/acceptance/supplier-overview-390.png)      | —                                                     |
| `supplier-orders`  | `/supplier/orders`      | [1440](screenshots/acceptance/supplier-orders-1440.png)        | [390](screenshots/acceptance/supplier-orders-390.png)        | [320](screenshots/acceptance/supplier-orders-320.png) |
| `supplier-order`   | `/supplier/orders/:id`  | [1440](screenshots/acceptance/supplier-order-detail-1440.png)  | [390](screenshots/acceptance/supplier-order-detail-390.png)  | —                                                     |
| revision sent      | `/supplier/orders/:id`  | [1440](screenshots/acceptance/supplier-revision-sent-1440.png) | [390](screenshots/acceptance/supplier-revision-sent-390.png) | —                                                     |
| `supplier-catalog` | `/supplier/catalog`     | [1440](screenshots/acceptance/supplier-catalog-1440.png)       | [390](screenshots/acceptance/supplier-catalog-390.png)       | —                                                     |
| `offer-edit`       | `/supplier/catalog/:id` | [1440](screenshots/acceptance/supplier-offer-edit-1440.png)    | [390](screenshots/acceptance/supplier-offer-edit-390.png)    | —                                                     |
| `import`           | `/supplier/import`      | [1440](screenshots/acceptance/supplier-import-1440.png)        | [390](screenshots/acceptance/supplier-import-390.png)        | —                                                     |
| `delivery`         | `/supplier/conditions`  | [1440](screenshots/acceptance/supplier-conditions-1440.png)    | [390](screenshots/acceptance/supplier-conditions-390.png)    | —                                                     |
| `supplier-profile` | `/supplier/profile`     | [1440](screenshots/acceptance/supplier-profile-1440.png)       | [390](screenshots/acceptance/supplier-profile-390.png)       | —                                                     |

### Платформа

| Hash             | Route                      | 1440                                                        | 390                                                       | 320                                                  |
| ---------------- | -------------------------- | ----------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------- |
| demo queue       | `/operator`                | [1440](screenshots/acceptance/operator-queue-1440.png)      | [390](screenshots/acceptance/operator-queue-390.png)      | [320](screenshots/acceptance/operator-queue-320.png) |
| `audit`          | `/operator/audit`          | [1440](screenshots/acceptance/operator-audit-1440.png)      | [390](screenshots/acceptance/operator-audit-390.png)      | —                                                    |
| admin gate       | `/admin` (demo build)      | [1440](screenshots/acceptance/admin-gate-1440.png)          | [390](screenshots/acceptance/admin-gate-390.png)          | [320](screenshots/acceptance/admin-gate-320.png)     |
| `admin`          | `/admin` (mock Supabase)   | [1440](screenshots/acceptance/admin-overview-1440.png)      | [390](screenshots/acceptance/admin-overview-390.png)      | [320](screenshots/acceptance/admin-overview-320.png) |
| `organizations`  | `/admin/organizations`     | [1440](screenshots/acceptance/admin-organizations-1440.png) | [390](screenshots/acceptance/admin-organizations-390.png) | —                                                    |
| `moderation`     | `/admin/moderation/:orgId` | [1440](screenshots/acceptance/admin-moderation-1440.png)    | [390](screenshots/acceptance/admin-moderation-390.png)    | —                                                    |
| `admin-catalog`  | `/admin/catalog`           | [1440](screenshots/acceptance/admin-catalog-1440.png)       | [390](screenshots/acceptance/admin-catalog-390.png)       | [320](screenshots/acceptance/admin-catalog-320.png)  |
| `admin-requests` | `/admin/requests`          | [1440](screenshots/acceptance/admin-requests-1440.png)      | [390](screenshots/acceptance/admin-requests-390.png)      | —                                                    |
| `incidents`      | `/admin/cases`             | [1440](screenshots/acceptance/admin-cases-1440.png)         | [390](screenshots/acceptance/admin-cases-390.png)         | —                                                    |
| `gates`          | `/admin/gates`             | [1440](screenshots/acceptance/admin-gates-1440.png)         | [390](screenshots/acceptance/admin-gates-390.png)         | [320](screenshots/acceptance/admin-gates-320.png)    |

## 4. Семантическая приёмка §9.5

| Критерий               | Доказательство (local)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Результат |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| Layout и иерархия      | Все снимки матрицы; sidebar/bottom nav, 3 колонки каталога на desktop, 2 на мобильном, карточки вместо таблиц; `e2e/reflow.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                          | PASS      |
| Токены                 | [redesign-system.md](redesign-system.md), [ui-states.md](ui-states.md); визуально: зелёный primary, demo-purple только для demo-маркировки, статусы не только цветом                                                                                                                                                                                                                                                                                                                                                                                         | PASS      |
| Тексты                 | Скриншоты + `src/app/i18n.ts`; ни одна CTA не обещает неработающую функцию; `/about` несёт полное раскрытие (`redesign-flow`: «full disclosure lives on /about»)                                                                                                                                                                                                                                                                                                                                                                                             | PASS      |
| Identity / demo        | «(демо)» на персонах, организациях, поставщиках, предложениях; баннер и footer «Концепт · вымышленные данные · реальные действия недоступны»; `redesign-flow`: landing/demo marking                                                                                                                                                                                                                                                                                                                                                                          | PASS      |
| Единицы и упаковка     | Карточка: «мешок 5 кг», «Цена за упаковку», MOQ/шаг отдельными строками; корзина: «6 × 3 200 ₸»; admin catalog: «420 000 ₸» (KZT ISO minor unit = 0); `money.ts` integer                                                                                                                                                                                                                                                                                                                                                                                     | PASS      |
| Timestamps / freshness | Раздельные «Цена обновлено …» и «Наличие обновлено …»; stale — «Цена устарела — нужно подтвердить» с временем; ревизия — «Новая редакция условий · Редакция 2»; `buyer-flow`: stale/unknown flagged, not current                                                                                                                                                                                                                                                                                                                                             | PASS      |
| Blocked reasons        | Корзина «Проблемы, мешающие отправке» + точная причина «Доступность «мало …» не подтверждает достаточное количество; требуется уточнение»; отправка disabled; `draft-cart-review`: changed offer version is an explicit blocker                                                                                                                                                                                                                                                                                                                              | PASS      |
| Exact revision         | «Текущая редакция», «Предложено · редакция», «Принять изменение», после решения «Согласование: Подтверждено»; `buyer-flow`: submit → supplier change → buyer acceptance; `draft-cart-review`: replay returns same request                                                                                                                                                                                                                                                                                                                                    | PASS      |
| Safe not-found         | `/procurement/:id` чужого id — «Закупка не найдена или недоступна (демо).»; `buyer-flow`: foreign persona cannot open guessed id; admin — safe denied/empty вместо null                                                                                                                                                                                                                                                                                                                                                                                      | PASS      |
| Disabled/empty states  | Admin: «Запросить исправление», «Сводка не подключена», «Запросить сведения» с причиной «не подключён»; обращения подключены к локальному append-only хранилищу (пустое состояние, форма открытия, заметка/статус/компенсация с причиной); уведомления — локальный in-app inbox (пустое состояние, безопасная ошибка, отметка прочитанного) и moderator-only очередь доставки с локальной доставкой/ошибкой; demo: `/admin` no-contour гейт; `redesign-flow`: read-only admin workspace + полный локальный разбор обращения + локальная доставка уведомления | PASS      |
| Нет verified/live      | Pending профиль не помечен verified; admin ограничение «не юридическая верификация»; ни один экран не заявляет реальную оплату/доставку/резерв                                                                                                                                                                                                                                                                                                                                                                                                               | PASS      |
| Tenant isolation (UI)  | Поставщик видит только свою ветку; покупатель — только свою организацию; `buyer-flow`: supplier cannot see another supplier's suborders; `accessibility`: role-aware menus                                                                                                                                                                                                                                                                                                                                                                                   | PASS      |

## 5. Keyboard, axe и reflow (§8 / §9.7)

### Axe (WCAG 2.1 A/AA)

- `e2e/accessibility.spec.ts` сканирует публичные страницы, кабинет покупателя,
  админ-гейт, демо-очередь, журнал и кабинет поставщика в desktop и mobile
  проектах: PASS (desktop + mobile, все достижимые экраны).
- `e2e/redesign-flow.spec.ts` дополнительные axe-проверки landing, ролей,
  role-aware меню и admin gates: PASS (desktop + mobile).

### Keyboard-only

| Проверка                                       | Тест                                                                                               | Результат |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------- |
| Skip-link появляется при фокусе, ведёт к main  | `redesign-flow`: mobile 320px reflow, menu keyboard…; `accessibility`                              | PASS      |
| Каталог: клавиатурный доступ к «Добавить»      | `buyer-flow`: catalog accessibility: keyboard can reach and activate add-to-basket                 | PASS      |
| Мобильное меню: фокус внутрь, Tab-trap, Escape | `redesign-flow`: workspace menu is a keyboard-safe modal drawer on mobile                          | PASS      |
| Вход: порядок фокуса и фокус после ошибки      | `account-flow`: keyboard-only sign-in keeps focus order and announces a safe error                 | PASS      |
| Корзина: select точки и submit без мыши        | `draft-cart-review`: UAT keyboard/reflow: location select and submit are reachable without a mouse | PASS      |
| Consent exact-version                          | `buyer-flow` / `draft-cart-review` review-flow, чекбокс нативно управляется клавиатурой            | PASS      |

Ограничение: реальный screen reader (NVDA/JAWS/VoiceOver/Orca) в этом окружении
недоступен — это остаётся открытым гейтом `A11Y-MANUAL-01` (см. §8).

### Reflow

`e2e/reflow.spec.ts` (новая регрессия) проходит публичный сайт, кабинет
покупателя, кабинет поставщика и платформенную поверхность на
320/390/430/768/1024/1440 и на 640 (1280 @200% zoom): PASS — 27 экранов × 7 ширин, 0 overflow-сбоев ([results-demo.json](screenshots/acceptance/results-demo.json)). В
mocked-Supabase сборке `redesign-flow` дополнительно измеряет каждый
админ-раздел на тех же ширинах: PASS — 7 разделов × 7 ширин, 0 overflow-сбоев ([results-account.json](screenshots/acceptance/results-account.json)).

Touch-target аудит на 320/390 (Chromium, `getBoundingClientRect`): после
исправлений все основные/иконочные действия ≥44×44. Ниже 44px остаются только
inline text links (skip-link, «Изменить», футер «О проекте») — исключение WCAG
для inline-текста; кнопки, чипы, селекты и поля приведены к 44px.

### 200% zoom

Проверен как эквивалент layout-ширины: окно 1280 при 200% zoom даёт 640 CSS px,
на этой ширине overflow отсутствует. Это layout-проверка в Chromium, а не
OS-level zoom на физическом устройстве.

## 6. Найденные дефекты и исправления

| #   | Симптом (local)                                                             | Причина                                                                                       | Исправление                                                              | Регрессия                                                     |
| --- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------- |
| 1   | `/basket` на 320px: документ 344px, горизонтальный скролл                   | Нативный `<select>` с длинными option-подписями задавал min-content 305px и распирал карточку | `src/styles.css`: `.field select { width: 100%; min-width: 0; }`         | `reflow.spec.ts`: basket @320; ручной замер 320 → 320         |
| 2   | Шапка на 320px: «Меню» ломалось на «Ме/ню» (47px, две строки)               | Кнопка сжималась flex-контейнером                                                             | `.workspace-menu { flex: none; white-space: nowrap; min-height: 44px; }` | `reflow.spec.ts`; `redesign-flow`: mobile 320 reflow/keyboard |
| 3   | Touch targets <44px: чипы 36px, селект роли/persona 38px, селект точки 35px | Компактные размеры не дотягивали до §8                                                        | Mobile-правило `min-height: 44px` для `.chip`, селектов и полей          | аудит 320/390: с 7 до 1 контроля <44 (inline text link)       |

Проверенные ранее сценарии не ослаблены: unit/domain/RPC-тесты и e2e-селекторы
сохранены; новые проверки только добавлены.

## 7. Локальные гейты (§9.7)

| Команда                                         | Результат (local)                                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `npm run format`                                | PASS                                                                                        |
| `npm run lint`                                  | PASS (0 errors; 2 pre-existing warnings `react-refresh` в `store.tsx`)                      |
| `npm run typecheck`                             | PASS                                                                                        |
| `npm run test:coverage`                         | `58 files / 511 passed`; statements 86.39%, branches 79.36%, functions 93.92%, lines 89.55% |
| `npm run build`                                 | PASS                                                                                        |
| `npm run verify:full`                           | PASS                                                                                        |
| `npm run e2e` (demo build)                      | `49 passed / 67 skipped` (skip: mock-only admin и дубль reflow в mobile project)            |
| `npm run e2e:ci` (mock Supabase build)          | `111 passed / 5 skipped`                                                                    |
| `npx supabase db reset && npx supabase test db` | `10 files / 447 tests` PASS (local stack)                                                   |

Все результаты — **local/CI на синтетике**. Это не staging/pilot/production
проверка и не доказательство реальных операций.

## 8. Recorded CI

- Push `6a4dbc5` (код, тесты, снимки): [CI run 46953599544](https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/46953599544) —
  job «End-to-end (Chromium, desktop + mobile)» PASS; job «Lint, typecheck,
  unit tests, build» упал только на format check `docs/product-roadmap.md`
  (не код) и исправлен в docs-коммите этой же ветки.
  [Local Supabase database tests run 46953599759](https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/46953599759) — PASS.
- `pull_request` checks выполняются на синтетическом merge-коммите GitHub и
  записываются отдельно в [PR #87](https://github.com/AisaKenzhi/horeca-marketplace/pull/87);
  они не доказывают состояние SHA кандидата и не заменяют push-прогон выше.
- Результаты — **local/CI**: self-hosted runner, синтетические данные, локальный
  mocked Supabase. Это не staging/pilot/production.

## 9. Остаточные гейты и честные ограничения

- **LOC-01 открыт.** `MESSAGES.kk` — алиас русского, реального казахского текста
  нет; язык переключается только через env-конфигурацию. Критический путь на
  `kk` не проверялся и не заявляется готовым.
- **A11Y-MANUAL-01 открыт.** В окружении нет NVDA/JAWS/VoiceOver, Orca/Firefox,
  DISPLAY/Xvfb и оператора. Axe и keyboard-тесты не заменяют ручной прогон
  скринридером; это остаётся внешним гейтом.
- **Admin — только local mocked Supabase.** Hosted/staging/pilot запрещены
  решением владельца (hosted Supabase descoped, guard PR #70); админ-разделы
  проверены на mock-строках, реальные организации не затрагивались.
- **Zoom** проверен как layout-эквивалент (640 CSS px) в Chromium; физического
  устройства/другого браузера нет.
- **Touch targets**: inline text links (<44px) — документированное исключение;
  остальные основные контролы ≥44px.
- **Нет реальных эффектов.** Ни один сценарий не создаёт заказ, оплату, возврат,
  резерв, доставку, сообщение или регистрацию; `submitted` — это запрос, а не
  заказ.
- **Демо-часы фиксированы** (`DEMO_NOW = 2026-11-19T12:00:00Z`), данные
  синтетические; timestamps в скриншотах — fixture-время, не текущее.

## 10. Product DoD по дизайну (§9)

- [x] Все четыре поверхности имеют coherent визуал и перечисленные экраны.
- [x] Ни одна роль не попадает в чужое workspace; role switch не выдаёт
      полномочий (тесты tenant isolation и admin gate).
- [x] Каждое заметное действие ведёт в рабочий сценарий либо показывает точную
      причину недоступности.
- [x] Корзина не checkout: деньги/свежесть/упаковка/доставка раздельны.
- [x] Изменения не применяются автоматически; принятие — по точной ревизии;
      приёмка не про деньги.
- [x] Pending профиль и synthetic demo не помечены verified/live.
- [x] 320px, zoom-эквивалент, keyboard, axe и контраст проверены локально.
- [x] Локальные гейты зелёные; business readiness не заявлена.

## 11. Как воспроизвести

```bash
npm run build && npm run preview          # demo build on 127.0.0.1:4173
npm run e2e                               # demo surfaces, axe, reflow
npm run e2e:ci                            # mocked Supabase admin + axe + reflow
npm run verify:full
npx supabase start && npx supabase db reset && npx supabase test db
```

Скриншоты и запись сняты Playwright-скриптами
[`scripts/acceptance-capture-demo.mjs`](../../scripts/acceptance-capture-demo.mjs),
[`scripts/acceptance-capture-account.mjs`](../../scripts/acceptance-capture-account.mjs)
и [`scripts/acceptance-record-flow.mjs`](../../scripts/acceptance-record-flow.mjs)
на локальной сборке; admin-снимки используют только mock-строки.
