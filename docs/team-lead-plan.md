# Team lead plan — честный Product Ready gate checklist и распределение задач

> **Исторический снимок координации от 30.11.2026.** Очередь, статусы и критерии ниже не применяются к Product Ready: их заменяет [автономный roadmap](product-roadmap.md). Бывшие запросы владельцу сняты [журналом решений](blocker-decision-briefs.md). Работу над дизайном ведёт отдельная сессия; текущий roadmap использует только её поставку.

**Назначение:** зафиксировать, что реально DONE локально, что BLOCKED и почему, и кто из команды делает следующий безопасный локальный срез. Это **не** отчёт о коммерческой, юридической или production готовности и **не** разрешение на внешние операции.

**Проверенная база:** `feat/horeca-unified-delivery-2026-11-24` @ `930cdb798ad82276f1db394c08c10b4ef842fefc` (локальный HEAD = `origin/feat/horeca-unified-delivery-2026-11-24`). Required checks на этом SHA: [CI 46337070843](https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/46337070843) — format/lint/typecheck/coverage/build + Chromium desktop/mobile E2E; [ephemeral local Supabase 46337070902](https://github.com/AisaKenzhi/horeca-marketplace/actions/runs/46337070902) — pgTAP + PostgREST + concurrency smoke. **Уровень доказательств: local/ephemeral CI на синтетических данных.**

---

## Итог: NO-GO для живого запуска

**Живой запуск, закрытый пилот с реальными участниками, публикация, подключение hosted/staging/production, реальные заказы, платежи, доставки и уведомления — NO-GO.**

Основания:

1. Нет юридического оператора, seller of record, договорной модели и письменного legal review (LEGAL-01).
2. Нет утверждённой формулы комиссии/маржи, налогов, документов и owner каждого расчёта (FIN-01); нет платёжного провайдера и sandbox-разрешения (PAY-01).
3. Нет выбранного ответственного за доставку, зон, тарифов и подтверждённой способности исполнять (FUL-01/FUL-02); приёмка и споры зависят от этого и от юридических сроков (RECEIVE-01).
4. Нет политики уведомлений, согласий/оснований, адресатов и отдельного разрешения на реальную отправку (OPS-NOTIFY-01); нет retention/deletion/privacy политики и оператора данных (SEC-PRIVACY-01, ACC-DELETE-01).
5. Нет разрешённой непроизводственной среды, SLO/RPO/RTO, backup/restore drill, on-call и abuse-лимитов (REL-_, STAGE-_).
6. Нет выбранного города/сегмента/когорты, метрик и stop criteria, подписи GO и approval на реальные операции (PILOT-*, LAUNCH-01).
7. Ручной screen-reader проход не выполнен (A11Y-MANUAL-01); `kk` — алиас `ru`, а не полная локализация (LOC-01).

Локальные unit/component/E2E/pgTAP тесты на синтетических данных доказывают **только локальную реализацию**. Они не доказывают спрос, юридическую силу, пищевую безопасность, платёжную жизнеспособность или работоспособность hosted-сервисов.

---

## Product Ready gate checklist

Legend: **DONE (local)** — подтверждено кодом и required checks на базе `930cdb7`; **BLOCKED** — нельзя завершить без решения владельца/профильного специалиста или разрешённой среды; **PARTIAL** — есть локальная часть, полный gate не закрыт.

### DONE локально (local/ephemeral)

| Gate / task ID                        | Статус       | Что подтверждено                                                                                                                                                            | Уровень      |
| ------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Build/CI — CI-BASE-01                 | DONE (local) | `930cdb7`: format, lint, typecheck, coverage, build green в CI run 46337070843; roadmap фиксирует 334 теста после PR #51                                                    | local CI     |
| E2E + axe — A11Y-AUTO-01              | DONE (local) | Chromium desktop/mobile и автоматический axe WCAG 2.1 A/AA gate в том же run 46337070843; 55 passed / 3 skipped зафиксировано в roadmap                                     | local CI     |
| DB gates — SEC-BASE-01                | DONE (local) | pgTAP + PostgREST + concurrency smoke green в run 46337070902; tenant/role/RLS/grants и узкие typed RPC; чужие ID дают безопасный not-found                                 | ephemeral CI |
| Demo path hermetic                    | DONE (local) | Клиентский SPA без сети и бэкенда при отсутствии Supabase env; синтетические данные; personas — переключатель, не Auth                                                      | local        |
| Buyer request — BUY-BASE-01           | DONE (local) | Атомарный `submitted` request, immutable snapshots строк/локации, frozen cart, idempotency; не называется принятым заказом                                                  | local CI     |
| Current terms — BUY-TERMS-01          | DONE (local) | Buyer явно принимает/отклоняет точную `termsVersion`; viewer read-only; молчание не согласие                                                                                | local CI     |
| Buyer UAT — BUY-UAT-01                | DONE (local) | Локальные сценарии на синтетических персонах (пустой каталог, stale/unknown, partial basket, version conflict, повтор submit); **не** исследование с реальными покупателями | local        |
| Supplier workflow — SUP-WF-01         | DONE (local) | Независимые ветви, version/idempotency/audit, immutable receipts; 7 узких RPC                                                                                               | ephemeral CI |
| Supplier inbox — SUP-INBOX-01         | DONE (local) | Frontend-only inbox поверх существующих RPC; только свои suborders                                                                                                          | local CI     |
| Response deadline — SUP-RESPONSE-01   | DONE (local) | Информационный срок, без таймера/авто-согласия; единая копия в обоих UI                                                                                                     | local CI     |
| Availability — STOCK-01               | DONE (local) | Наблюдение поставщика без остатка/резерва/гарантии; единая копия в обоих каталогах                                                                                          | local CI     |
| Order boundary — ORDER-01             | DONE (local) | Parent остаётся `submitted`; ни одного статуса `order/paid/reserved/delivered/invoice`                                                                                      | local CI     |
| Moderator capability — MOD-01         | DONE (local) | Техническая доверенная роль, deny-by-default grants, append-only аудит, запрет self-approval; **не** юридическое полномочие                                                 | ephemeral CI |
| Catalog ops — CAT-OPS-01              | DONE (local) | Версионное изменение цены/валюты/доступности с `expectedVersion` через узкий RPC                                                                                            | ephemeral CI |
| CSV import / money / packaging        | DONE (local) | Целые minor units KZT, раздельные единицы/MOQ/step/fee, безопасный импорт без формул и дублей, typed errors                                                                 | local CI     |
| Keyboard/reflow a11y — A11Y-MANUAL-01 | PARTIAL      | Keyboard-only вход/выбор локации/submit, reflow 320px, восстановление фокуса (PR #38); screen-reader не проверен                                                            | local CI     |

### BLOCKED — почему и что нужно

| Gate / task ID                            | Почему BLOCKED                                                                                                | Кто снимает                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| LEGAL-01                                  | Нет оператора, юрисдикции, seller of record, договоров, правил претензий/возвратов и письменного review       | Владелец + квалифицированный консультант      |
| FIN-01                                    | Нет формулы цены/комиссии, налогов, документов, payout/reconciliation и accounting owner                      | Владелец + бухгалтер/консультант              |
| PAY-01                                    | Не выбран провайдер/страна/валюта; sandbox не разрешён; реальные платежи запрещены                            | Владелец после LEGAL-01/FIN-01                |
| FUL-01 / FUL-02                           | Нет ответственного, зон, тарифов, сроков, подтверждённой способности исполнять и правил исключений            | Владелец/операционный владелец                |
| RECEIVE-01                                | Зависит от FUL-01 и юридических сроков/процедуры претензий                                                    | Владелец + консультант; локальный срез — ниже |
| OPS-NOTIFY-01                             | Нет адресатов, каналов, шаблонов, согласий/оснований, dedupe/retry политики и разрешения на реальную отправку | Владелец + privacy/legal review               |
| OPS-SUPPORT-01                            | Зависит от MOD-01 (локально DONE), SEC-PRIVACY-01 и утверждённых процедур споров                              | Владелец/оператор                             |
| SUP-ONBOARD-01                            | Нет сегмента, списка документов допуска и владельца проверки                                                  | Владелец (PILOT-01) + оператор допуска        |
| SEC-PRIVACY-01 / ACC-DELETE-01            | Нет оператора данных, целей/оснований, сроков хранения, удаления/экспорта, breach process                     | Владелец + privacy/legal review               |
| LOC-01                                    | `kk` — алиас `ru`; нет native-терминологии и currency policy; FX требует одобрения                            | Владелец + носитель языка                     |
| REL-OBS-01 / REL-BACKUP-01 / REL-ABUSE-01 | Нет разрешённой nonprod-среды, SLO/RPO/RTO, on-call, лимитов и redaction                                      | Владелец инфраструктуры                       |
| A11Y-MANUAL-01 (screen reader)            | Нет NVDA/JAWS/VoiceOver и оператора; полный accessibility sign-off не заявляется                              | Владелец/QA с инструментом                    |
| STAGE-01 / STAGE-02                       | Нет разрешения на создание/подключение изолированной nonprod-среды и секретов                                 | Владелец                                      |
| PILOT-01 / PILOT-02 / PILOT-EXEC-01       | Нет города/когорты/метрик/stop criteria, GO и approval на реальные операции и участников                      | Владелец                                      |
| LAUNCH-01                                 | Нет pilot criteria, Go/No-Go, deploy approval и проверенной экономики                                         | Владелец                                      |

---

## Распределение задач четырём агентам

**Общие правила для всех:** отдельная worktree от свежего integration HEAD, отдельная ветка, PR **в integration feature branch**, никаких push/merge/deploy без отдельного согласования, `DONE` только после merge и зелёных required checks. Ни один агент не меняет `AGENTS.md`, hard limits, не подключает hosted/live БД, не отправляет сообщения и не собирает реальные данные. Обратимые дефолты фиксируются в `docs/*-boundary.md` с явным блоком «открытые вопросы владельца»; юридические и финансовые выборы не делаются — см. [`decision-register.md`](decision-register.md).

### 1. Coder — RECEIVE-01, локальный обратимый срез приёмки

- **Зависимости:** ORDER-01 и SUP-WF-01 уже DONE в базе. FUL-01/юридические сроки остаются за владельцем: **не** реализовывать доставку, тарифы, возвраты, выплаты или авто-спор. Координация с QA по E2E и с designer по копирайту.
- **Criteria приёмки:**
  - typed доменный/repository срез фиксации наблюдаемых фактов (`accepted`, `missing`, `damaged`, `mismatch`, `expired`) с actor, timestamp, quantity, reason code и ссылкой на синтетическое доказательство;
  - запись append-only; исправление — компенсирующим событием, а не переписыванием истории;
  - серверная проверка tenant/роли в `src/data` (buyer receiver vs viewer/supplier), чужой ID → безопасный not-found;
  - копия UI прямо говорит, что это локальная фиксация, а не возврат/оплата/юридический акт приёмки;
  - unit + component + pgTAP негативные роли/tenant + E2E частичной приёмки; `verify:full` и `e2e:ci` зелёные;
  - `docs/receiving-boundary.md`: обратимый дефолт + открытые вопросы владельца (сроки претензий, доказательства, dispute-процедура).
- **Запрещено:** реальные PII/документы, обещание refund, статусы `paid/delivered`.

### 2. Backend — OPS-NOTIFY-01, локальный outbox-контракт без отправки

- **Зависимости:** SUP-WF-01 и BUY-TERMS-01 как источники событий; согласия/каналы/провайдер — owner decision, не выбирать. Координация с designer по шаблонам и с QA по негативным тестам.
- **Criteria приёмки:**
  - типизированные события outbox с ключом дедупликации `(tenant, event type, object version, recipient)`; повтор безопасен и идемпотентен;
  - retry/backoff с ограниченным числом попыток и видимым dead-letter в локальном UI; fake-адаптер **без сетевых вызовов**;
  - адресат выводится сервером из tenant/membership; чужой tenant не получает событие; deny-by-default grants и pgTAP негативные кейсы;
  - ни одного внешнего email/SMS/push/мессенджера; копия UI явно говорит, что ничего не отправляется;
  - дополнительно (только документ, без политики): черновой data inventory для SEC-PRIVACY-01 — перечень полей/акторов/целей «как есть в коде» + вопросы владельцу; сроки хранения **не выбирать**;
  - `docs/notification-boundary.md` и `verify:full`/`e2e:ci` зелёные.
- **Запрещено:** выбор провайдера, реальная отправка, согласие из молчания.

### 3. Designer — LOC-01 локальный прототипный проход по терминологии и доступности копий

- **Зависимости:** может стартовать параллельно; финальные строки согласовываются с coder/backend по новым экранам приёмки и outbox. Native-терминология и currency policy остаются за владельцем.
- **Criteria приёмки:**
  - единая русская терминология buyer/supplier/operator, включая новые экраны приёмки и outbox; различение sell unit / pack / MOQ / step / supplier minimum / delivery fee;
  - `kk` остаётся явно маркированным частичным скаффолдом (`kk: ru`), а не полной локализацией; даты/время `ru-KZ`; валюта явная на offer; FX не добавляется;
  - automated axe и keyboard/reflow на изменённых экранах остаются зелёными; ни одного обещания оплаты/доставки/возврата/юридической силы в копиях;
  - `docs/localization-checklist.md` со списком проверенного и открытыми вопросами владельцу (языки пилота, терминология носителя, валютная политика).
- **Запрещено:** выдавать алиас `kk` за перевод, выбирать валюту/FX, заявлять accessibility sign-off.

### 4. QA — evidence pack и верификация новых срезов

- **Зависимости:** после merge срезов coder/backend/designer (или против согласованного candidate build); screen-reader оператор отсутствует → эта часть остаётся BLOCKED.
- **Criteria приёмки:**
  - запустить `verify:full`, `npm run verify`, `e2e:ci` против локального preview; зафиксировать SHA, результаты и уровень `local` без переноса на hosted/production;
  - расширить E2E: частичная приёмка, видимость dedupe/retry outbox, терминология/валюта, негативные роли и чужой tenant; axe gate зелёный;
  - обновить `docs/a11y-manual-checklist.md`: что проверено (keyboard/reflow), что нет (screen reader/zoom) — без полного sign-off;
  - вести NO-GO register launch-gates из раздела выше и не превращать локальные тесты в утверждение о спросе, юридической силе или платёжеспособности;
  - прогон только на локальном preview, никогда на публичном хосте.
- **Запрещено:** публикация, деплой, реальные участники, реальные платежи/сообщения.

**Порядок:** coder, backend и designer стартуют параллельно от `930cdb7`; QA подключается после их merge в integration. Любое расхождение remote HEAD/required checks останавливает работу до свежей проверки.

---

## Что я проверил, а что нет

- Проверил локально: HEAD и `origin/feat/horeca-unified-delivery-2026-11-24` = `930cdb7`; через GitHub API (read-only) — три required check-run'а на этом SHA, все `success`. Код: `kk: ru` в `src/app/i18n.ts`, дефолты `VITE_DEFAULT_LOCALE`/`VITE_STALENESS_HOURS`, локальная demo-панель уведомлений без отправки, наличие переходных domain-тестов (`orderLifecycle`, `supplierSuborderWorkflow`, `freshness` и др.).
- **Не** перезапускал полный `verify:full`/`e2e:ci` в рамках этой docs-задачи и **не** запускал pgTAP локально (Docker) — результаты выше взяты из зафиксированных CI run'ов на базе.
- Не делал push, merge, deploy, не подключал hosted/live БД и не трогал чужие worktree/ветки.
- Statuses в [`product-roadmap.md`](product-roadmap.md) обновлены только там, где они фактически подтверждены кодом/коммитами базы `930cdb7`; новый `DONE` не выдуман.
