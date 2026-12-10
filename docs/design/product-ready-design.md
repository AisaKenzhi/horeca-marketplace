# HoReCa — готовый дизайн для реализации

**Статус handoff:** READY FOR IMPLEMENTATION / local design reference. Это законченный дизайн, не утверждение о готовности работающего продукта и не разрешение на запуск. Исполнитель продуктового кода переносит компоненты и сценарии в существующую архитектуру; этот PR не меняет `src/`, зависимости, миграции или бизнес-правила.

**Начать здесь:** скачать и открыть [кликабельный макет](product-ready-prototype.html) в браузере. Один автономный HTML, без сервера, библиотек, внешних шрифтов, картинок, сетевых запросов и хранения. Панель сверху переключает 38 экранов; она относится к макету и **не переносится в продукт**. Основные переходы работают через URL hash. Форма не отправляет данные, импорт не читает файл, переключение кабинета не авторизует пользователя. Все организации, ассортимент, цены и события вымышлены. Не вводить реальные сведения.

## 1. Решения, уже принятые за дизайнера

1. **Название продукта — Aspazo.** Прямое решение владельца от 06.12.2026 переименовало продукт: визуальная подпись `aspazo.` и знак из `docs/brand/aspazo/` заменяют прежнюю подпись `horeca.`. Прежняя формулировка «название остаётся HoReCa» перекрыта этим решением; имя репозитория `AisaKenzhi/horeca-marketplace` при этом не меняется. Нового домена, логотипов третьих лиц или конкурентных материалов нет.
2. **Один продукт, четыре поверхности:** публичный сайт, кабинет покупателя, кабинет поставщика, административная панель. Общие токены и компоненты; разная плотность и навигация. Никакой публичной кнопки «Стать администратором».
3. **Тёплый профессиональный стиль:** бумажный фон, тёмно-зелёный текст и основной CTA, терракота только для акцента главного сайта, собственные векторные упаковки. Не consumer grocery с акциями, таймерами и выдуманными рейтингами.
4. **Русский интерфейс, KZT, Казахстан.** Алматы и сухие товары используются только как обратимые синтетические примеры. Город в макете не доказывает реальное покрытие. RU не изображать как работающий переключатель на неготовые языки.
5. **Главный сайт — полноценная входная точка:** ценность, категории, процесс, поставщикам, FAQ, вход и первый запуск. Без вымышленных клиентов, чисел оборота, отзывов, «проверенного качества» и гарантированной доставки.
6. **Покупатель оформляет потребность, а не оплачивает:** основная копия — «закупка», «заявка», «проверить». Нет карты, escrow, единого счёта, комиссии, payout, автоакцепта или скрытой доставки.
7. **Platform-as-seller сохраняется как текущая продуктовая схема:** единая заявка платформе, независимые группы источников поставки. Юридический продавец не определён дизайном. Источник и условия каждой группы всегда видны; не возвращать старую Notion-модель прямой оплаты поставщику и не выдавать техническую модель за юридическую.
8. **Светлая тема одна.** Не добавлять неотревьюенную тёмную тему. Системный Arial/Helvetica с кириллицей; Georgia italic только для акцентной строки hero. Не подключать удалённые шрифты.
9. **Неизвестное показывается неизвестным.** Доставка без тарифа не равна 0 ₸. Неизвестная зона удерживает группу. Будущие платежи/юридические документы — честное недоступное состояние, не фальшивые работающие кнопки.
10. **Визуальный источник — HTML, поведенческий — этот документ.** HTML создан отдельно от отчётного шаблона: макету нужны точные продуктовые токены, а не цвета темы просмотрщика. Это намеренное отклонение от шаблона HTML-отчётов. Файл не является заготовкой нового production-приложения.

## 2. Основание и границы

- Проверенный integration HEAD при начале: [`fd40410`](https://github.com/AisaKenzhi/horeca-marketplace/commit/fd40410a2639b4a97ce40c002f915169275d13c1), ветка `feat/horeca-unified-delivery-2026-11-24`. Три проверки HEAD были зелёными: unit/build, Chromium desktop/mobile, ephemeral local Supabase. Classic branch-protection details недоступны через API (403); это не означает разрешение обходить gates.
- [Концепция](https://app.notion.com/p/41d9e5c158c7819b9773fa68d771bcfb), [функциональная спецификация](https://app.notion.com/p/41d9e5c158c781a6bd9cc4fe3e5fa863), [карточка проекта](https://app.notion.com/p/4269e5c158c7816aac5acb4ca050fccb) — продуктовый контекст, а не актуальное поведение. Старый текст прямых сделок конфликтует с текущей platform-as-seller схемой; решение выше явно снимает конфликт для дизайна. Notion не изменён.
- Прямое указание владельца: готовый красивый дизайн, включая главную, покупателя, поставщика и админ-панель; продуктовый код пишет другой агент. Данный пакет заменяет необходимость спрашивать владельца о цветах, компоновке, навигации, copy и состояниях.
- `AGENTS.md` остаётся обязательным. Только синтетические данные; никакого deploy/publish, production, реальных заказов, денег, документов, сообщений или сторонних контактов. Слияние только после разрешения владельца.
- Старые `redesign-system.md` и `ui-states.md` описывают текущий CSS-срез. Для нового дизайна применять этот пакет целиком, не наслаивать второй конфликтующий набор правил поверх старого CSS. Доменные инварианты и permission checks сохранять.

## 3. Токены и композиция

### Цвета

| Токен             | Значение              | Назначение                                             |
| ----------------- | --------------------- | ------------------------------------------------------ |
| `--paper`         | `#f5f4ef`             | Фон рабочего пространства и сайта                      |
| `--surface`       | `#ffffff`             | Карточки, header, sidebar                              |
| `--ink`           | `#243e32`             | Заголовки, активный текст                              |
| `--text`          | `#283b32`             | Основной текст                                         |
| `--muted`         | `#637168`             | Вторичный текст, метаданные; не disabled через opacity |
| `--line`          | `#dce1d8`             | Декоративные границы, разделители                      |
| `--control`       | `#7a897f`             | Границы полей и интерактивных контролов                |
| `--green` / hover | `#284e3a` / `#1c3b2a` | Основные действия                                      |
| `--green-wash`    | `#e9efe6`             | Выбранная навигация, позитивный статус                 |
| `--orange` / wash | `#af4628` / `#fbede5` | Hero accent, выбранное избранное                       |
| `--amber` / wash  | `#805600` / `#fff3d6` | Неизвестно, нужно решение, stale                       |
| `--red` / wash    | `#a13332` / `#fff0ee` | Ошибка, отказ, destructive                             |
| `--blue` / wash   | `#315b80` / `#edf3fa` | Информация, процесс, focus outline                     |
| `--demo` / wash   | `#5f467d` / `#f1ebf9` | Только демо, не успех операции                         |

Вторичный текст на бумаге/белом, текст CTA на зелёном, текст каждого семантического статуса на своей заливке должны иметь ≥4.5:1. Контрольная граница на поверхности ≥3:1. `--line` не использовать как единственный визуальный признак поля. Цвет не заменяет текст статуса или error message.

### Размеры

| Элемент          | Desktop                                     | Mobile                                                |
| ---------------- | ------------------------------------------- | ----------------------------------------------------- |
| Public content   | max 1280 px, padding 40 px                  | padding 20 px; 16 px на ≤370                          |
| Workspace        | sidebar 218 px; header 83 px; content 34 px | без sidebar; header 76 px; content 20 px              |
| Sidebar / tablet | 195 px на ≤1190                             | скрыт на ≤780                                         |
| Hero             | 2 колонки, 550 px min-height, padding 54×52 | 1 колонка, контентная высота, padding 31×25           |
| H1               | workspace 34/1.14; hero 66/1.03             | workspace 30; hero 52, на 320 — 44                    |
| H2 / H3          | 26 / 18 px, weight 600                      | те же, длинное переносится                            |
| Body / control   | 14 / 12 px; line-height 1.5                 | сохраняются; product meta не ниже 9 px при реализации |
| Card             | radius 16, border 1, padding 24             | padding 20                                            |
| Product card     | radius 12; art 168 px                       | art 150 px; 135 px на 320                             |
| Button           | min-height 44, padding 11×18, radius 8      | минимум 44 для primary; icon touch target ≥44         |
| Modal            | max-width 560, padding 26, max-height 90vh  | viewport inset 16, scroll внутри                      |
| Gap              | 8 / 12 / 16 / 20 / 24 / 32 / 40 / 60        | те же значения, без случайных промежутков             |

Иконки — тонкая линия 1.5 px, 18–24 px; использовать существующие компоненты либо SVG из макета, без новой зависимости. Пакеты/hero-иллюстрации нарисованы внутри HTML. Они обозначают категорию, не достоверный внешний вид реального товара. На товарных карточках title и SKU остаются текстом, не внутри картинки.

## 4. Полный реестр экранов

**Legend:** «сейчас» — существующий адрес/область; «целевой» — предложенная внутренняя route в реализации, не claim о существующем route. Hash — точный якорь автономного макета. При реализации demo/account path не смешивать.

### Публичный сайт и доступ

| Hash            | Целевая route / текущая область          | Содержание и основное действие                                                 | Обязательные исключения                                                             |
| --------------- | ---------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `home`          | `/` сейчас                               | Header, hero, категории, 3 шага, блок поставщикам, footer; «Перейти в каталог» | Видимый локальный/demo scope; нет статистики/гарантий                               |
| `for-suppliers` | `/for-suppliers` целевой                 | Supplier value, каталог/заявки/редакции; «Стать поставщиком»                   | Регистрация не равна модерации и публикации                                         |
| `about`         | `/about` сейчас                          | Модель работы, ограничения, FAQ, правовые разделы                              | Нет утверждённого текста договора → явная заглушка, реальный signup закрыт          |
| `login`         | `/account` сейчас                        | Email/password, recovery, registration                                         | Loading, invalid credentials без раскрытия аккаунта, auth unavailable               |
| `register`      | `/account?intent=buyer\|supplier` сейчас | Выбор роли с описанием                                                         | Роль — намерение, не разрешение; admin не предлагается                              |
| `recovery`      | `/account/recovery` целевой              | Email, нейтральный ответ                                                       | «Если аккаунт существует…», expired link, retry; никакой отправки без допуска       |
| `onboarding`    | `/account` workspace сейчас              | Организация, город, первая buyer-точка или категории supplier                  | Existing memberships → сначала выбрать org; no membership / pending / access denied |

Header для незалогиненного: logo, Каталог, Поставщикам, Как это работает, Войти, Начать закупку. Mobile оставляет logo и два действия; информационные разделы доступны в footer. В реальном account flow intent сохраняется после Auth, но права берутся только из membership/RLS. При незаданном локальном Supabase — понятный unavailable, не фиктивный вход.

### Покупатель

| Hash            | Route / область                           | Содержание и действие                                                         | Состояния / ограничения                                                             |
| --------------- | ----------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `catalog`       | `/catalog` demo, `/account` catalog slice | Поиск, категории, supplier/fresh filters, sort, product cards, «В корзину»    | Loading/empty/error/stale/unknown price/no availability/zero exact price            |
| `product`       | `/catalog/:offerId` целевой               | Supplier, SKU, sell/base units, MOQ, step, независимые timestamps, conditions | Нет exact base coefficient → не выводить сравнение; no price ≠ 0                    |
| `basket`        | `/basket` сейчас                          | Явная точка, supplier groups, line qty, group min, zone, delivery             | Empty, min shortfall, stale/changed price, uncovered/unknown zone, unknown delivery |
| `review`        | `/basket/review` целевой                  | Итоговая проверка по готовым группам, согласие по точной версии               | Неизвестный тариф не включать как 0; blocked groups остаются с причинами            |
| `orders`        | `/procurement` сейчас                     | Закупки, приоритет решений, состояния независимых ветвей, повтор              | Empty/no results/loading/error/read-only role                                       |
| `order`         | `/procurement/:id` сейчас                 | Parent + группы, 3 оси статусов, line items, события                          | Частичность не скрывать общим зелёным статусом; safe not-found для чужого id        |
| `revision`      | detail / current-terms slice сейчас       | Before/after по строкам, версия, причина, разница; принять/отклонить          | Решение только по exact revision; conflict → reload, не повторять старый accept     |
| `receiving`     | detail / receiving сейчас                 | Requested/expected/observed quantities, discrepancy, note                     | Только receiver/owner; запись не означает refund/payment/document                   |
| `lists`         | `/lists` сейчас                           | Списки с составом, добавить с перепроверкой                                   | Missing/stale/pack changed явно показаны; новый черновик, не копия цены             |
| `notifications` | `/notifications` сейчас                   | Локальный inbox, unread, deep links                                           | Read state ≠ business decision; external channels unavailable                       |
| `settings`      | `/account` workspace сейчас               | Org basics, точки, явный selected location                                    | Tenant scoped; смена точки revalidates basket; нельзя «первую точку» молча          |
| `team`          | `/account` memberships сейчас             | Участники, роли, manual invite, revoke                                        | Last-owner protection, expired/revoked invitation, denied non-owner                 |
| `documents`     | `/account/documents` целевой              | Тип/номер/дата/сторона/закупка для будущих документов                         | Сейчас empty, никаких реальных файлов/фиктивного Download                           |
| `states`        | Только design reference                   | Полная галерея loading, empty, errors, conflict, denied                       | Не добавлять маршрут галереи в рабочую навигацию продукта                           |

Buyer sidebar: Каталог → Корзина → Закупки → Списки → Документы → Уведомления; Организация снизу. Mobile bottom: Каталог / Корзина / Закупки / Ещё. **«Ещё» в продукте открывает sheet со всеми оставшимися разделами**, а не прячет Списки/Документы/Уведомления; в макете ведёт в настройки ради короткого визуального пути. Счётчик корзины — сумма sell quantities, не number of SKUs; если решено показывать позиции, подпись явно «позиций».

### Поставщик

| Hash               | Route / область                            | Содержание и действие                                                             | Состояния / ограничения                                                        |
| ------------------ | ------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `supplier`         | `/supplier` demo / `/account` сейчас       | Новые заявки, в сборке, stale catalog, profile review                             | Только агрегаты своей организации; нет GMV/revenue без источника               |
| `supplier-orders`  | `/supplier/orders` целевой                 | Own groups, New/In progress/Needs buyer decision                                  | Не видит соседние ветви/чужие закупки                                          |
| `supplier-order`   | `/supplier/orders/:id` целевой             | Ответ по строкам, available qty, price, reason, revision                          | Отказ с причиной; changed unit/qty/price/date требуют buyer consent            |
| `fulfillment`      | `/supplier/orders/:id/fulfillment` целевой | Pick/ready/handoff, фактический состав и время                                    | Нельзя собирать непринятую редакцию; ready ≠ shipped ≠ received                |
| `supplier-catalog` | Supplier catalog slice сейчас              | SKU, unit, price timestamp, availability timestamp, publication                   | Draft/pending/published/rejected/stale — не одна ось                           |
| `offer-edit`       | `/supplier/catalog/:id` целевой            | Name/SKU/category/sell unit/base coefficient/price/MOQ/step/availability/validity | Integer minor-unit storage; no negative, exact pack coefficient, dirty state   |
| `import`           | Existing CSV account slice                 | File requirements, preview/diff, errors, atomic apply, dedupe                     | Не применять при errors; concurrency version conflict; size/rows из валидатора |
| `delivery`         | `/supplier/conditions` целевой             | Group minimum, free threshold, tariff, zones, response window                     | Все поля независимы. Неизвестное блокирует применимое действие                 |
| `supplier-profile` | `/account` supplier profile сейчас         | Org name, categories, description, review progress                                | Pending не Verified; бизнес-профиль ≠ качество товара                          |

Sidebar: Обзор / Заявки / Мой каталог / Импорт / Условия и зоны / Профиль. Mobile: Обзор / Заявки / Каталог / Ещё (sheet со всеми остальными). New offer и import — разные действия. Контактные/налоговые данные не собирать в demo; будущие поля только после обоснованного допуска данных.

### Административная панель

| Hash             | Route / область                 | Содержание и действие                                                  | Состояния / ограничения                                                      |
| ---------------- | ------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `admin`          | `/admin` сейчас                 | Queues: supplier review, catalog review, exceptions, operational gates | Trusted moderator RPC; pending auth → skeleton, denied → safe denied         |
| `organizations`  | `/admin/organizations` целевой  | Search/type/status, pending/suspended/active, detail                   | Org summary only; никаких privileged roles из client metadata                |
| `moderation`     | Existing operator moderation    | Submitted profile/revision, reason, approve/request info/reject, audit | Exact version, reason required for negative/request-more, conflict безопасен |
| `admin-catalog`  | `/admin/catalog` целевой        | Publication review + freshness separately, correction reason           | Seller profile approval не автопубликация товара; no safety badge            |
| `admin-requests` | Existing admin request overview | Parent/group status, exception, links to scoped summary                | Не перехватывать решение покупателя; no silent edits                         |
| `incidents`      | `/admin/cases` целевой          | Shortage/context, internal note, status, timeline                      | Нет автоматических refund/payout; notes append-only                          |
| `audit`          | `/operator/audit` demo сейчас   | Time, actor role, event, entity/version, result, filters               | Append-only, no edit/delete/export of PII; timezone label обязательна        |
| `gates`          | `/admin/gates` целевой          | Read-only payment/delivery/notification/verification readiness         | Никаких production enable toggles; UI не разрешение внешней операции         |

Sidebar: Обзор / Организации / Каталог / Заявки / Обращения / Журнал / Допуски. Mobile: Обзор / Организации / Каталог / Ещё. Администратор не становится buyer/supplier для просмотра деталей: отдельная server-authorized summary view. Макет переиспользует визуальные детали ради reference, **не моделирует impersonation или права API**.

## 5. Компоненты: состав и варианты

| Компонент           | Обязательный состав                                                             | Варианты / контракт                                                                  |
| ------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| AppShell            | Sidebar, org/role context, location, notification, content                      | buyer/supplier/admin; mobile bottom + more sheet; role not permission                |
| PublicHeader/Footer | Navigation, access CTAs, disclosure, informational links                        | Публичный/авторизованный; no fake legal links claiming an accepted agreement         |
| PageHeader          | Eyebrow, H1, short description, primary/secondary                               | 1 primary; destructive не главный CTA                                                |
| Button/IconButton   | Text/icon, focus, submitting label                                              | primary / outline / ghost / danger / disabled + visible reason / pending             |
| StatusBadge         | Text, optional icon                                                             | success/warning/error/info/demo/neutral; no color-only meaning                       |
| Notice              | Tone, specific reason, next action                                              | stale, delivery unknown, conflict, error, local-only                                 |
| OfferCard           | Supplier, sell pack, price/sell unit, exact base price, MOQ, step, 2 timestamps | Add/min increment; no current price → clarify; unavailable → unavailable             |
| QuantityControl     | Decrease/output/increase, contextual accessible labels                          | Enforce min/step; below min → explain; explicit remove, no silent rounding           |
| SupplierGroup       | Name, lines, min progress, delivery/zone, status, totals                        | Ready/held/stale/outside zone; no combined invoice semantics                         |
| RevisionDiff        | Exact revision, changed fields, before/after, reason, delta                     | Loading/current/conflict/accepted/rejected; confirmation shows exact change          |
| DataTable           | Header, cells, row actions, filters, empty result                               | Mobile labelled cards; short audit has horizontal scroll only if genuinely necessary |
| FormField           | Visible label, helper, error linked by id                                       | pristine/dirty/invalid/disabled/pending; no placeholder-only label                   |
| EmptyState          | What is empty, why, constructive CTA                                            | first-use/filter-empty/no-permission distinct; no false success icon                 |
| Modal/Sheet         | Title, close, content, actions                                                  | Focus trap, Escape, return focus; destructive cancel remains possible                |
| Timeline            | Event label, actor/role, timestamp/timezone                                     | Не claims of actual events when fixture; append-only actual history                  |
| CsvPreview          | Added/updated/unchanged/errors, before/after rows                               | Atomic apply, explicit version/key, disabled on errors                               |
| Toast               | Short action outcome, aria-live polite                                          | Never sole carrier of blockers, destructive decision, validation or money change     |

Не переносить string interpolation/innerHTML из макета в React. В приложении использовать typed props и React escaping, Repository/RPC для permission/mutations; не duplicate domain formulas в UI.

## 6. Поля и вычисления

### Предложение

Поля: `offerId`, seller/source id + display label, SKU, title, category, sell unit, pack amount/unit, exact base coefficient или none, price minor KZT или unknown, MOQ in sell units, sell step, price observedAt + validUntil, availability status + observedAt, publication state. Price freshness и availability freshness вычислять раздельно текущими domain helpers, не hard-code 24 часа в стилях. Если timestamp отсутствует — «Время обновления неизвестно», не «сейчас».

Формула display: деньги форматируются из integer minor units через существующий `money.ts`; UI не считает float. `line total = price per sell unit × valid sell quantity`. Base price только когда exact coefficient совместим. Free-delivery threshold, supplier minimum, MOQ и step не подменяют друг друга. Базовая единица не используется для quantity step без точного пересчёта.

### Корзина и проверка

- Сначала buyer organization/membership → location → per-group coverage. Никаких чужих точек и fallback «первая точка».
- Для каждой группы: собственный subtotal, min, min shortfall, delivery unknown/known, freshness, blocking reasons, send readiness. Unknown/unsupported zone не превращать в zero fee или общий ошибочный success.
- Если часть групп готова, разрешённый действующей доменной моделью partial submit показывает **точный список отправляемых и остающихся групп**, их причины и сумму товаров каждой. В дизайне disabled-default безопаснее неявной частичной отправки. Никогда не удалять held group из корзины без решения пользователя.
- В макете initial: рис 2 × 4 200 = 8 400 ₸; масло 3 × 5 900 = 17 700 ₸; Альфа = 26 100 ₸. Стоимость доставки неизвестна, поэтому это **не сумма к оплате**. Пример detail включает отдельную группу Бета 7 800 ₸; это фиксированная другая fixture-закупка, не результат initial cart.
- Успешный экран доступен в макете отдельной кнопкой «Показать успешный дизайн», которая не изображает снятие реального блокера. В продукт её не переносить; success только по Repository/RPC result с idempotency key.

### Revision и приёмка

Редакция 2: масло 3 → 2, цена единицы 5 900 без изменений, line total 17 700 → 11 800, group total 26 100 → 20 200, delta −5 900. При accept конкретной v2 не менять Бета. При conflict показать новую v3 и заново попросить решение. Повтор кнопки/сети не дублирует решение.

Приёмка хранит observed, expected, unit, discrepancy reason, actor и время. Negative/NaN/invalid step → inline error. «Сохранить наблюдения» не выставляет payment/refund/dispute resolved. Ограничивать роли в boundary, не только визуально.

## 7. Состояния и точная копия

| Условие                   | Текст                                                                                             | Действие                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Initial loading           | «Загружаем предложения…»                                                                          | Skeleton без фальшивых чисел; `aria-busy`                     |
| Fetch failure             | «Не удалось загрузить данные. Попробуйте ещё раз.»                                                | «Повторить»; старые данные обозначены неактуальными           |
| Empty basket              | «Здесь начинается следующая закупка»                                                              | «Открыть каталог»                                             |
| Search empty              | «Ничего не нашли»                                                                                 | «Сбросить фильтры»                                            |
| Price unknown             | «Цена по запросу»                                                                                 | «Уточнить условия», Add заблокирован                          |
| Price stale               | «Цена устарела · обновлена {date/time}»                                                           | Перепроверить; до подтверждения нельзя отправить              |
| Price changed             | «Цена изменилась: {before} → {after}»                                                             | Явное согласие, не accept через закрытие notice               |
| Availability unknown      | «Наличие не подтверждено»                                                                         | Независимый статус, не маскировать свежей ценой               |
| Min not reached           | «До минимума группы не хватает {amount}»                                                          | Продолжить покупки; blocked reason в группе                   |
| Delivery unknown          | «Стоимость доставки не определена. Не включена в сумму.»                                          | Уточнение, не 0 ₸                                             |
| Zone missing              | «Зона для этой точки не определена»                                                               | Выбрать известную точку / уточнить условия                    |
| Version conflict          | «Условия изменились. Обновите данные и проверьте новую редакцию. Ваше решение не было применено.» | «Обновить условия»                                            |
| Double submit pending     | «Отправляем заявку…»                                                                              | Disable duplicate, same idempotency key on retry              |
| Wrong tenant / guessed id | «Объект не найден или недоступен»                                                                 | Назад в свою область; никаких чужих имён/id                   |
| No role                   | «Нет доступа к этому разделу»                                                                     | В своё пространство / запрос у владельца org                  |
| Disabled feature          | «Оплата не подключена»                                                                            | Read-only explanation, не CTA «Оплатить»                      |
| Recovery submitted        | «Если аккаунт существует, вы получите инструкцию»                                                 | В макете: письмо не отправлено                                |
| Import error              | «Импорт не применён. Исправьте ошибки в {n} строках.»                                             | Errors list with row/column/reason; no partial apply silently |
| No documents              | «Документов пока нет»                                                                             | Explanation, не fake downloadable invoice                     |

Ошибки не пропадают только в toast; inline copy остаётся возле поля/группы. Safe error catalogue, no internal SQL, токенов, stack traces и foreign entity ids. Отмена/уход при dirty form → confirm discard, сохранить введённое при recoverable error.

## 8. Адаптивность и доступность

- Целевые ширины: **320, 390, 430, 768, 1024, 1440 px**, плюс 200% zoom и keyboard-only. Общий horizontal overflow запрещён; локальный data viewport допускается только с понятным именем и видимым scroll affordance.
- Desktop: public max-width, spacious hero, 3–4 category columns; workspace sidebar, 3 product columns; на 1190 — 2. Mobile: 2 product columns, no filter sidebar, filters sheet, 1-column details, total after groups; no fixed total overlapping content.
- Tables превращаются в labelled cards: first cell headline, каждая оставшаяся пара label/value, status и action в карточке. Не скрывать колонки с qty/unit/price/status. Семантическая таблица и reading order сохраняются.
- Bottom nav имеет safe-area padding; content bottom padding не менее nav height + 20. «Ещё» содержит весь вторичный nav и выбранную роль/организацию. Точка и org доступны без горизонтального обрезания.
- Min 44×44 touch target для основных/icon действий; маленькие badge — не кнопки. В макете некоторые secondary preview-controls компактны; в продукте обеспечить фактическую зону 44 px независимо от видимой иконки.
- Focus ring 3 px blue + 3 px offset. Skip link **появляется при фокусе**. Один H1, landmark main/nav, `aria-current`, видимые labels, native inputs, `aria-describedby` для errors, text status, `aria-live` для outcomes. Skeleton `aria-busy`, `prefers-reduced-motion` без shimmer.
- Modal/sheet: initial focus, Tab trap, Escape, close label, restore focus; focus не уходит в background. Не делать всю карточку button, если внутри есть отдельные контролы.
- Pack illustrations decorative `aria-hidden`; товар определяется title. Keyboard и screen-reader pass остаётся работой coding agent, не доказан одним визуальным макетом.

## 9. Задание кодирующему агенту: порядок и приёмка

1. Зафиксировать DOM/flows/permission tests существующей integration branch. Взять отдельную ветку, не переписывать приложение. Plan authority — обновлённый `docs/product-roadmap.md`; этот файл — authority для визуала.
2. Ввести общие токены и Button/Field/Status/Notice/Empty/Modal/Table компоненты. Заменять старый визуальный слой последовательно, без двух независимых тем. Не менять business helpers ради совпадения картинки.
3. Публичные страницы и Auth intent → buyer shell/catalog/detail/cart/review → request/revision/receiving/lists/settings/team → supplier → admin. Существующий account workspace разложить по экранам, сохранив boundaries. Proposed routes не расширяют серверные полномочия.
4. Для ещё не разрешённой бизнес-функции реализовать **точное disabled/empty состояние из этого пакета**, а не обход допуска и не TODO-вопрос владельцу. Ни одна CTA не должна обещать working feature, которой нет. Политики/договоры и реальные контакты не выдумывать.
5. Выполнить визуальное сравнение на указанных ширинах. Acceptance: layout, hierarchy, spacing, tokens, copy, identity, units, timestamps, blocked reasons и exact revision совпадают по смыслу с эталоном. Production markup может отличаться.
6. Сохранить existing unit/domain/RPC tests; добавить только содержательные flow tests для изменения поведения. Regression: cart freshness, zone/minimum, partial groups, supplier-owned branches, revision conflict, repeat draft, CSV atomic/dedupe, last-owner protection, moderator gate, safe errors. Нельзя ослаблять проверки ради скриншота.
7. Run repo gates: `npm run verify:full`, `npm run verify`, `npm run format`, `npm run e2e`, `npm run e2e:ci`, `npx supabase db reset && npx supabase test db` на **локальном** стеке. Отдельно keyboard/axe/reflow. Отчёт всегда называет local/CI, не staging/production.
8. PR только в integration feature branch; скриншоты desktop/mobile и короткий UI flow recording после согласованного тестирования. Merge — после review и зелёных required checks в пределах разрешения владельца. Это не разрешение на main, deploy, hosted DB или реальные внешние эффекты.

### Продуктовый DoD для дизайна

- Все четыре поверхности имеют coherent визуал и все перечисленные экраны; нет «дизайн потом».
- Ни одна роль не попадает в чужое workspace, role switch не выдаёт полномочий.
- Every prominent action ведёт в рабочий разрешённый сценарий либо показывает честную причину недоступности.
- Корзина не становится checkout; group money/freshness/pack/delivery visible и раздельны.
- Changes не auto-applied, acceptance exact-revision, receiving не деньги.
- Ни pending profile, ни synthetic demo не помечены verified/live.
- 320px, zoom, keyboard, axe и контраст проверены в продукте; local checks зелёные, business readiness не заявлена.

## 10. Что доказывает сам макет

Он фиксирует визуал, информационную архитектуру, копию и примеры взаимодействий. Он **не** доказывает авторизацию, RLS, сетевые операции, бизнес-модерацию, доступность всего production DOM или реализацию всех целевых routes. В нём страницы — независимые иллюстративные fixtures: не трактовать переходы между ролями как имитацию backend.

Нельзя копировать в продукт: top designbar, page chooser, successful-design bypass, synthetic role jumps, generic outcome toasts, fixture entity ids/time, inline HTML interpolation. Вместо этого — существующие typed components, server/domain boundaries и реальные local test fixtures.
