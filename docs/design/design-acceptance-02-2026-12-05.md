# DESIGN-ACCEPT-02 — приёмка экранов после LOC-01 и UI-POLISH-01 (local)

**Задача.** Повторно снять визуальные acceptance-доказательства для экранов,
добавленных или изменённых после
[DESIGN-ACCEPT-01](design-acceptance-2026-12-02.md): приватность и закрытие
аккаунта, `/admin/cases`, `/notifications`, `/admin/health`, а также обновлённые
после `UI-POLISH-01` поверхности (компактный бренд в sidebar, мобильная панель
покупателя, карточки каталога) и выборочная проверка казахской локали после
`LOC-01`.

**Среда — только local.** Локальная mocked-Supabase сборка
(`VITE_SUPABASE_URL=http://127.0.0.1:4173`, `npm run e2e:ci` build) на
loopback-preview. Все auth/REST-вызовы замоканы в браузере, внешние запросы
прерваны. Ничего не развёрнуто на staging/pilot/production, hosted Supabase не
подключался, реальных аккаунтов, заказов, оплат, возвратов, доставок, сообщений
и регистраций нет. Все значения — синтетические.

| Параметр   | Значение                                                                                 |
| ---------- | ---------------------------------------------------------------------------------------- |
| Ветка      | `task/design-accept-02-2026-12-05`                                                       |
| База       | `a0a7aed` (integration `feat/horeca-unified-delivery-2026-11-24`)                        |
| Сборка     | локальная mocked Supabase, `VITE_SUPABASE_URL=http://127.0.0.1:4173`                     |
| Браузер    | Chromium (Playwright), `reducedMotion: reduce`, locale `ru-RU`                           |
| Скрипт     | [`scripts/design-accept-02-capture.mjs`](../../scripts/design-accept-02-capture.mjs)     |
| Результаты | [`screenshots/design-accept-02/results.json`](screenshots/design-accept-02/results.json) |

## 1. Что снято

1. **Платформа (локальный mocked Supabase).** `/admin/health` — наблюдаемость
   локального контура с честными состояниями («Недоступно», «Не подключено»,
   «В норме») и явным ограничением «это не health-эндпоинт staging или
   production». `/admin/cases` — пустое состояние обращений и форма ручного
   открытия; статусы, возвраты и выплаты не подключены.
2. **Аккаунт (локальная mock-сессия).** Панель «Данные и конфиденциальность»
   (`#workspace-privacy`): версия уведомления `2026-12-02`, экспорт собственных
   данных, закрытие аккаунта. Кнопка «Закрыть аккаунт» заблокирована до ввода
   причины и подтверждения `ЗАКРЫТЬ`; после ввода обоих полей становится
   доступной. Ничего не отправлялось, аккаунт не закрывался.
3. **Покупатель.** `/notifications` (RU 1440/390 и KK 390), каталог RU 1440/390/320
   и KK 1440/390, компактный бренд в sidebar (1440), мобильная нижняя панель в
   KK (390).
4. **Обновления после `UI-POLISH-01`.** Компактный бренд `horeca.` без
   обрезанного слогана в sidebar шириной 181 px; локализованные единицы в
   карточках (`бут. 1 л`, `мешок 5 кг`), цена за единицу `640 ₸ / кг`, без
   латинских `kg`/`l` и без дублирования упаковки; SVG-иконка корзины в мобильной
   панели вместо эмодзи.
5. **Выборочная `kk` (после `LOC-01`).** Каталог покупателя и уведомления на
   казахском; `<html lang="kk">`, переключатель языка в шапке, казахские
   подписи навигации (`Каталог`, `Себет`, `Сатып алулар`, `Тағы`) и заголовок
   `Хабарламалар`. Account-путь остаётся русским (вне среза LOC-01).

## 2. Скриншоты

| Экран                           | Маршрут          | 1440                                                                | 390                                                                | 320                                                       |
| ------------------------------- | ---------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------- |
| Админ: наблюдаемость            | `/admin/health`  | [1440](screenshots/design-accept-02/admin-health-1440.png)          | [390](screenshots/design-accept-02/admin-health-390.png)           | [320](screenshots/design-accept-02/admin-health-320.png)  |
| Админ: обращения                | `/admin/cases`   | [1440](screenshots/design-accept-02/admin-cases-1440.png)           | [390](screenshots/design-accept-02/admin-cases-390.png)            | [320](screenshots/design-accept-02/admin-cases-320.png)   |
| Покупатель: уведомления RU      | `/notifications` | [1440](screenshots/design-accept-02/buyer-notifications-1440.png)   | [390](screenshots/design-accept-02/buyer-notifications-390.png)    | —                                                         |
| Покупатель: уведомления KK      | `/notifications` | —                                                                   | [390](screenshots/design-accept-02/buyer-notifications-kk-390.png) | —                                                         |
| Покупатель: каталог RU          | `/catalog`       | [1440](screenshots/design-accept-02/buyer-catalog-1440.png)         | [390](screenshots/design-accept-02/buyer-catalog-390.png)          | [320](screenshots/design-accept-02/buyer-catalog-320.png) |
| Покупатель: каталог KK          | `/catalog`       | [1440](screenshots/design-accept-02/buyer-catalog-kk-1440.png)      | [390](screenshots/design-accept-02/buyer-catalog-kk-390.png)       | —                                                         |
| Компактный бренд в sidebar      | `/catalog`       | [1440](screenshots/design-accept-02/buyer-sidebar-brand-1440.png)   | —                                                                  | —                                                         |
| Мобильная панель покупателя     | `/catalog` (KK)  | —                                                                   | [390](screenshots/design-accept-02/buyer-mobile-nav-kk-390.png)    | —                                                         |
| Аккаунт: приватность            | `/account`       | [1440](screenshots/design-accept-02/account-privacy-1440.png)       | [390](screenshots/design-accept-02/account-privacy-390.png)        | —                                                         |
| Аккаунт: подтверждение закрытия | `/account`       | [1440](screenshots/design-accept-02/account-close-confirm-1440.png) | —                                                                  | —                                                         |

## 3. Reflow и overflow

`results.json` фиксирует 35 измерений (`documentWidth` против
`viewportWidth`) на ширинах спеки 320/390/430/768/1024/1440 и на эквиваленте
200% zoom (640 CSS px) для пяти экранов: `buyer-catalog`, `buyer-catalog-kk`,
`buyer-notifications`, `admin-health`, `admin-cases`. **Провалов 0.** Консольных
ошибок 0, ошибок страницы 0; внешние запросы в этом прогоне не выполнялись
(маршрут-фильтр прерывает всё вне loopback-preview).

## 4. Семантика (записи `results.json`)

- Каталог: заголовок «Всё для вашей кухни», упаковка `мешок 5 кг`, латинских
  `kg`/`l` в теле нет.
- Бренд в sidebar: `horeca.`, слоган скрыт компактным вариантом (не обрезан),
  ширина колонки 181 px.
- Мобильная панель: `Каталог`, `Себет`, `Сатып алулар`, `Тағы`; SVG-иконка
  корзины присутствует.
- Уведомления: RU «Уведомления» с демо-пустым состоянием; KK «Хабарламалар».
- `/admin/health`: «Наблюдаемость», общий статус «Недоступно» (сессия
  недоступна в mock-контуре), честная граница «Внешний мониторинг, оповещения,
  пейджер и сбор логов не подключены… это не health-эндпоинт staging или
  production».
- `/admin/cases`: «Обращения», пустое состояние и форма «Открыть локальное
  обращение».
- Приватность: «Данные и конфиденциальность», версия уведомления `2026-12-02`,
  кнопка закрытия `disabled` до подтверждения и `enabled` после ввода причины и
  `ЗАКРЫТЬ` (отправки не было).

## 5. Гейты (local / ephemeral CI)

- `npm run format` — PASS.
- `npm run verify` — PASS (lint 0 errors / 2 прежних fast-refresh warning, **684 unit-теста**, typecheck, build).
- `npm run e2e` (demo build) — **61 passed / 0 failed** (85 ожидаемых skip: mock-only admin и дубль reflow в mobile project).
- `npm run e2e:ci` (mocked-Supabase build) — **133 passed / 0 failed** (13 ожидаемых skip).
- Скриншот-прогон — 19 снимков, 0 console/page errors, 0 overflow-провалов.

## 6. Что это не доказывает

Локальные скриншоты и mocked-Supabase доказывают только локальную реализацию
на синтетических данных. Они не доказывают работу hosted/staging/pilot/
production, реальную доступность внешних провайдеров, юридическую силу
уведомления о данных или закрытия аккаунта, а также не заменяют ручную проверку
скринридером и вычитку казахского текста носителем языка.
