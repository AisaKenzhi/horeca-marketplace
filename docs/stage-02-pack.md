# STAGE-02 — локальная репетиция release candidate

Пакет задачи roadmap **17 · STAGE-02**. Среда доказательств — **local**:
локальный Supabase стек (loopback), свежая сборка текущего checkout,
loopback preview. Hosted staging и production не существуют и здесь не
появляются: владелец scoped STAGE-01 на «Supabase, но только локальный стек»
(см. [blocker-decision-briefs.md](blocker-decision-briefs.md)). Поэтому это
доказательство уровня **local**, а не staging или production.

## Что сдаёт задача

- **Скрипт** `scripts/release-candidate-rehearsal.mjs` (`npm run rehearse:release`)
  — единственный источник процедуры. Он прогоняет на одном candidate SHA:

  1. **Чистая установка и локальный гейт** — `git archive HEAD` в отдельный
     каталог (никогда не рабочее дерево и не `.env`-файлы), `npm ci`,
     `npm run format`, `npm run verify` (lint → typecheck → unit tests →
     build). Фиксируется sha256 `dist/index.html` и число asset-файлов.
  2. **Upgrade миграций** — БД пересобирается в схему **предыдущего**
     candidate (merge REL-BACKUP-01 `e2cdcf6`, 17 миграций), затем в неё
     вставляются синтетические строки (buyer- и supplier-организация под
     фиктивным `auth.users`, вставка от имени этого пользователя как в
     существующих smoke), после чего накатываются **новые** миграции
     candidate (`20261203130000`, `20261203140000`) отдельными
     транзакциями — как при деплое. Проверяется: строки выжили, новая
     таблица `private.local_abuse_windows` появилась, история миграций
     содержит ровно base + новые, а **pgTAP candidate проходит на
     апгрейженной схеме с уже существующими данными**.
  3. **Rollback упавшей миграции и forward-fix** — файл миграции с ошибкой
     посередине применяется одной транзакцией: Postgres откатывает его
     целиком (проверяется, что объектов не осталось), затем исправленный
     forward-fix применяется успешно. Supabase миграции forward-only, поэтому
     «откат» здесь — атомарный rollback транзакции + forward-fix, а не
     down-миграции.
  4. **Backup/restore rehearsal** — существующая процедура REL-BACKUP-01
     (`scripts/supabase-backup-restore-rehearsal.mjs`) перезапускается на этом
     candidate: дамп `public` + `private`, восстановление в изолированную БД,
     построчная сверка, RLS/политики/grants.
  5. **PostgREST и конкурентность** — `supabase-import-postgrest-smoke.mjs`
     и `supabase-buyer-request-concurrency-smoke.mjs` на том же стеке.
  6. **Smoke собранного demo-артефакта** — loopback `vite preview` отдаёт
     `/`, `/catalog`, `/basket`, `/admin`, `/about` (200 + SPA shell).
  7. **Финальное состояние** — `supabase db reset` и `supabase test db`
     возвращают локальный стек в чистое состояние candidate и подтверждают
     pgTAP.

- **Evidence JSON** — `docs/stage-02/rehearsal-<runId>.json` (run id, SHA
  candidate и base, версии node/npm/Supabase CLI/psql/Postgres, каждая фаза с
  длительностью и деталями, sha256 артефакта). Скрипт пишет его в
  `test-results/stage-02/`, финальный прогон копируется в `docs/stage-02/`.

- **Guard'ы**:
  - **Одна цель.** Подключение всегда берётся из `supabase status -o env` —
    того стека, который резолвит Supabase CLI. Если `DB_URL`/`API_URL` в
    окружении указывают на другой стек, скрипт падает **до** любых записей:
    иначе psql-фазы били бы в одну БД, а `db reset`/pgTAP — в другую. Другой
    стек выбирается средствами CLI (например `SUPABASE_STACK`), и тогда
    `status` возвращает его, а все фазы согласованы.
  - **Pre-flight защита данных.** Коммитнутый seed пуст, поэтому любые строки
    в application-таблицах `public` **и** `private` (орг., корзины, заявки;
    сохранённые privacy-решения и состояние аккаунта) — это чьё-то локальное
    workspace-хранилище, которое rebuild схемы и финальный `db reset` сотрут.
    Скрипт считает такие строки до первой деструктивной операции и
    отказывается работать, пока оператор не пересчитает риск:
    `STAGE02_ALLOW_DATA_LOSS=1` подтверждает потерю явно, а число строк/таблиц
    попадает в evidence (`preflight`). Репетиция — на одноразовом стеке.
  - `DB_URL`/`API_URL` только loopback (hosted отклоняется до любых действий);
    connection settings передаются через env (`PG*`), а не argv — включая
    переиспользуемые smoke-скрипты, которые больше не кладут пароль в
    командную строку;
  - lock-файл не даёт двум прогонам одновременно ресетить общий локальный
    стек; секреты/URL редактируются в сообщениях об ошибках.
  - Миграции, тесты и финальный reset берутся из архива коммита
    (`git archive HEAD`), а не из рабочего каталога; untracked-файлы
    считаются dirty, поэтому evidence не может сослаться на SHA, который
    воспроизводит не то дерево.

## Как запускать

```bash
npx supabase start            # локальный стек
npm run rehearse:release      # полная репетиция, evidence в test-results/stage-02/
```

Переменные: `STAGE02_BASE_SHA` (по умолчанию `e2cdcf6` — предыдущий candidate
для upgrade-пути), `STAGE02_ALLOW_DATA_LOSS=1` (явное подтверждение стирания
существующих application-строк на целевом стеке; по умолчанию репетиция
отказывается работать с непустым стеком). Подключение берётся из
`supabase status -o env` автоматически; целевой стек выбирается средствами
CLI (например `SUPABASE_STACK`), а не переменными подключения.
`STAGE02_REUSE_CLEAN_INSTALL=1` — только для разработки самого скрипта
(переиспользует прошлую чистую установку и только от того же SHA; в
доказательном прогоне не используется).

Зависимости хоста: `psql`/`pg_dump` 17 (postgresql-client) — версия клиента
совпадает с локальным Postgres 17.12; сам скрипт fail-fast'ит с понятной
ошибкой, если клиента нет.

## Результаты (финальный прогон)

Прогон `028ce4c0a541` на чистом candidate `8ea6c16` (ветка
`task/stage-02-2026-12-05`), база upgrade-пути `e2cdcf6`; evidence —
[stage-02/rehearsal-028ce4c0a541.json](stage-02/rehearsal-028ce4c0a541.json).
Pre-flight: `existingApplicationRows: 0` на целевом стеке (reseed перед
прогоном), guard данных подтверждён двумя негативными тестами — отказ при
существующих строках в `public` и отдельно при строке только в `private`
(сохранённое privacy-решение) без `STAGE02_ALLOW_DATA_LOSS`.

| Фаза                                                                 | Результат                                                                                                                       | Длительность |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Чистая установка и гейт (`git archive` + `npm ci` + format + verify) | pass; `dist/index.html` sha256 `c30b085a…`, 9 asset-файлов                                                                      | 283.8s       |
| Upgrade миграций (`e2cdcf6` → candidate)                             | pass; 17 base + 2 новые (`20261203130000`, `20261203140000`), обе синтетические строки выжили, pgTAP на апгрейженной схеме pass | 16.4s        |
| Rollback упавшей миграции + forward-fix                              | pass; объекты упавшей транзакции откатились, forward-fix применился                                                             | 0.5s         |
| Backup/restore rehearsal                                             | pass (`scripts/supabase-backup-restore-rehearsal.mjs`, exit 0)                                                                  | 5.1s         |
| PostgREST + concurrency smokes                                       | pass                                                                                                                            | 5.2s         |
| Smoke собранного demo-артефакта                                      | 200 + SPA shell на `/`, `/catalog`, `/basket`, `/admin`, `/about`                                                               | 0.5s         |
| Финальный reset + pgTAP                                              | 19 миграций, все тесты pass                                                                                                     | 66.0s        |

Версии прогона: node `v26.12.1`, npm `12.0.2`, Supabase CLI `3.5.0`, psql
`17.12` (Debian), Postgres `17.12`. Это **local**-результат на синтетических
данных; hosted staging и production не проверялись, потому что их нет.

## Что это доказывает и что нет

**Доказывает (local):** release candidate собирается из committed-дерева
чистой установкой; миграции candidate накатываются на схему предыдущего
candidate с данными и не теряют строки; pgTAP проходит на апгрейженной БД;
упавшая миграция откатывается атомарно, forward-fix работает; backup/restore,
PostgREST и concurrency smokes проходят; собранный demo-артефакт отвечает на
ключевые маршруты; финальный reset возвращает чистое состояние.

**Не доказывает:** hosted staging/production deploy, реальные нагрузки и
данные, off-site backup, RPO/RTO продакшена, безопасность инфраструктуры,
юридическую или платёжную готовность. CI (`ci.yml`, `supabase-db.yml`) на
каждом push отдельно прогоняет clean build, ephemeral pgTAP/PostgREST и
backup/restore; локальная репетиция добавляет upgrade/forward-fix и
согласованность артефакта с candidate SHA.

## Recovery / rollback

- **Миграция candidate сломалась на локальном/эфемерном стеке:** Postgres
  откатывает файл транзакцией (проверено фазой 3); исправление выпускается
  forward-fix миграцией, down-миграции не используются.
- **Данные повреждены:** `scripts/supabase-backup-restore-rehearsal.mjs`
  восстанавливает снимок в изолированную БД и сверяет его построчно; на
  локальном стеке чистое состояние возвращается `npx supabase db reset`.
- **Плохой demo-артефакт:** демо — статика; откат — пересобрать предыдущий
  integration SHA и заменить `/var/www/horeca-demo` (никаких серверных
  данных и миграций не затрагивается).
- **Hosted staging:** отсутствует по решению владельца; появится только
  отдельным PR с доступами, секретами и runbook, без изменения этого контракта.
