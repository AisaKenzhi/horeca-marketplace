# QA — redesign testing slice (local evidence pack)

**Уровень доказательств: `local` / `ephemeral CI`, синтетические данные.**
Этот отчёт не доказывает спрос, юридическую силу, пищевую безопасность,
платёжеспособность, работу hosted/staging/production и не является разрешением
на публичный запуск. Реальный пилот и запуск остаются **NO-GO**.

## Границы и исходное состояние

- Рабочая директория: `r-design-qa`, ветка `test/team-qa-redesign-2026-11-30`,
  база `c2bb1be61de84147a943f253483d99ede82d5b33`.
- Зона изменений только: `e2e/redesign-flow.spec.ts` и этот отчёт. `src/**`,
  `docs/product-roadmap.md`, `supabase/**` не трогались. Push, merge, deploy,
  hosted/live БД и внешние операции не выполнялись.
- Свежая проверка перед стартом: `git ls-remote origin` →
  `refs/heads/feat/horeca-unified-delivery-2026-11-24 =
c2bb1be61de84147a943f253483d99ede82d5b33`, `main = 1980bcf2...`; три
  required check-run'а на этом SHA — `success`:
  - Lint, typecheck, unit tests, build — run `46387790187`, job `141742387309`;
  - End-to-end (Chromium, desktop + mobile) — run `46387790187`, job `141742387785`;
  - Ephemeral local Supabase (pgTAP + PostgREST) — run `46387790010`, job `141742386967`.
    Это базовые проверки интеграционного SHA, а не проверки редизайна.
- Во время прогона remote integration HEAD сдвинулся с `c2bb1be` на
  `d3403a3b9a187d8c932368ee8a183bcef7c8fa66` (docs-only redesign plan). Все
  цифры ниже относятся к реально проверенной базе `c2bb1be`; проверки после
  этого docs merge не выполнялись.
- Чужие срезы на момент прогона **не слиты** в интеграционную базу: локальные
  ветки `feat/team-coder-redesign-2026-11-30` и `feat/team-admin-2026-11-30`
  находятся на `c2bb1be`, а их изменения существуют только как незакоммиченная
  работа в чужих worktree. Поэтому новый E2E-срез честно **пропускается** на
  текущем build, а не выдаётся за проверенный редизайн.

## Что добавлено

`e2e/redesign-flow.spec.ts` — 10 сценариев × 2 проекта (desktop/mobile
Chromium). Все тесты gated: в `beforeEach` открывается `/`, и при отсутствии
CTA «Открыть демо-каталог» тест пропускается с причиной
`Redesign slice is not integrated into this build`. После merges среза те же
проверки начнут выполняться без правки тестов. Ожидаемые подписи взяты из
`docs/redesign-plan.md` lead-а (не редактировался).

| Требование среза                                                                                                                       | Покрытие в E2E                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Публичный лендинг доступен анонимно, CTA в демо и локальный аккаунт, честный дисклеймер, без ложных обещаний оплаты/доставки           | тест «public landing…»                                                                                                                                                                          |
| Регистрация предлагает «Я клиент / Я поставщик», нет предвыбора, выбор не становится авторизацией (проверяется body `/auth/v1/signup`) | тест «registration offers…»; радио или `aria-pressed` кнопки, выбор с клавиатуры                                                                                                                |
| Buyer-меню показывает только buyer-разделы; supplier — только supplier                                                                 | тест «buyer and supplier menus…» (демо-персоны «Айдос — владелец кафе» и «Альфа — оператор каталога»)                                                                                           |
| Admin-меню только у доверенной платформенной демо-персоны, без роли `platform admin`                                                   | тест «admin menu is limited…»                                                                                                                                                                   |
| Admin panel: безопасный отказ при недоверенной роли и видимая очередь у доверенной                                                     | тест «demo admin route gives a safe refusal» (демо, прямой URL) и два account-теста с mock `is_platform_moderator` false/true; проверяется отсутствие кнопок «Одобрить/Отклонить» и чужих строк |
| Мобильный reflow 320/375px, aria-expanded меню, фокус после ошибки, `role="alert"`, возврат фокуса на submit                           | тест «mobile 320px reflow…» только в проекте `mobile-chromium`                                                                                                                                  |
| Automated axe WCAG 2.1 A/AA на лендинге, форме регистрации и всех трёх меню                                                            | тест «axe WCAG 2.1 A/AA gate…», timeout 90s (как в существующем `e2e/accessibility.spec.ts`)                                                                                                    |
| Демо-маркировка остаётся видимой                                                                                                       | тест «demo marking stays visible…» на `/`, `/demo`, `/operator` (`.notice-demo`, «приватный P0-прототип», «синтетические данные»)                                                               |

Моки те же, что в `e2e/account-flow.spec.ts`, `e2e/negative-regression.spec.ts`
и `e2e/mobile-buyer-flow.spec.ts`: Supabase Auth/REST перехватываются только на
`http://127.0.0.1:4173`, все UUID синтетические, реальные аккаунты и действия
не создаются.

## Фактические прогоны на базе `c2bb1be`

### `npm run verify:full` — green

- `npm run format`: `All matched files use Prettier code style!`
- `npm run lint`: **0 errors**, 2 уже существующих `react-refresh` warnings в
  `src/app/store.tsx` (строки 61 и 133); правила линтера не ослаблялись.
- `npm run typecheck`: без ошибок.
- `npm run test:coverage`: **40/40 test files, 394/394 tests passed**, 85.63s.
- Coverage (v8): Statements **84.73%** (1882/2221), Branches **77.47%**
  (1427/1842), Functions **92.11%** (432/469), Lines **88.14%** (1718/1949).
- `npm run build`: успех, 114 modules transformed.

### `npm run verify` — green

- lint/typecheck без ошибок (те же 2 warnings), **40/40 files, 394/394 tests**,
  build успех.

### `npm run e2e:ci` — green

- Build с локальными mock env: успех, 114 modules transformed.
- Playwright: **96 tests, 92 passed, 4 skipped, 0 failed**, ≈2.6m (после интеграции всех срезов).
- Из 23 skipped: **20** — новые redesign-тесты (10 сценариев × desktop/mobile,
  гейт отсутствия лендинга); **3** — устоявшиеся пропуски (`account-flow`
  «unconfigured mode» в двух проектах и `mobile-buyer-flow` в desktop).
- Существующий `e2e/accessibility.spec.ts` (axe на всех доступных демо-экранах)
  прошёл в обоих проектах: desktop 14.3s, mobile 16.9s.

### Зафиксированный environmental hazard

Первая попытка `npm run e2e:ci` на этой же базе дала нерепрезентативные
массовые failures: `playwright.config.ts` использует
`reuseExistingServer: true`, а порт `4173` уже занимал preview **другого**
worktree со незакоммиченным редизайном. Этот прогон отбракован и в цифры выше
не включён. Для чистового прогона перед `e2e:ci` был поднят собственный
`npm run preview -- --strictPort --host 127.0.0.1` из этого worktree; сеть и
браузер работали только с локальным preview. Рекомендация ведущему/CI: не
переиспользовать общий порт 4173 между параллельными worktree, иначе `-e
ci` может тестировать чужую сборку. Изменять `playwright.config.ts` в этой
задаче не разрешено (вне зоны QA).

## NO-GO register (при зелёных локальных gates)

1. **Нет proof редизайна:** чужие кодовые срезы не в базе; 20 новых сценариев
   пропущены. Нельзя заявлять, что лендинг, выбор роли, меню и админ-панель
   проверены, пока они не слиты и тесты не пошли в `passed`.
2. **NO-GO для staging/production/hosted Supabase:** не подключались, не
   мигрировались, не деплоились; pgTAP локально не перезапускался в этом
   срезе (Docker не использовался), результаты базового ephemeral CI взяты
   из проверенных run'ов на `c2bb1be`.
3. **NO-GO для реальных участников, регистрации компаний, заказов, оплат,
   выплат, доставки, сообщений и уведомлений** — только синтетические данные
   и локальные mocks.
4. _*LEGAL-01 / FIN-01 / PAY-01 / FUL-02 / SUP-ONBOARD-01 / OPS-* /
   SEC-PRIVACY-01 / REL-_ / STAGE-* / PILOT-* / LAUNCH-01** остаются
   открытыми решениями владельца; локальные тесты их не закрывают.
5. **Accessibility sign-off не полный:** автоматический axe gate зелёный, но
   ручной NVDA/JAWS/VoiceOver и zoom 200/400% не проверены (A11Y-MANUAL-01
   остаётся BLOCKED).
6. **LOC-01:** `kk` — частичный алиас `ru`; FX и валютная политика не
   выбраны; тесты не подтверждают полную локализацию.

## Следующий шаг после интеграции

На merge-SHA coder/admin срезов повторить `verify:full` и `e2e:ci`, убедиться,
что 20 новых сценариев перестали пропускаться и прошли в обоих проектах;
если фактические подписи CTA/ролей отличаются от плана — обновить селекторы
в `e2e/redesign-flow.spec.ts` и зафиксировать новые точные цифры в этом
отчёте. Обновление roadmap и PR в integration — за владельцем/lead; QA
ветку не пушил и не мержил.
