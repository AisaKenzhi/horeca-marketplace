/**
 * Minimal i18n scaffold.
 *
 * UI strings are not hard-coded in components. Russian is the default for the
 * demo (a reversible assumption), and Kazakh is stubbed so the structure for a
 * second locale exists. Terminology is marked as needing review, not finalised.
 */

export type Locale = "ru" | "kk";

export const LOCALES: readonly Locale[] = ["ru", "kk"];

export interface Messages {
  readonly app: {
    readonly title: string;
    readonly subtitle: string;
    readonly demoBanner: string;
  };
  readonly nav: {
    readonly catalog: string;
    readonly basket: string;
    readonly lists: string;
    readonly procurement: string;
    readonly supplier: string;
    readonly operator: string;
    readonly audit: string;
    readonly notifications: string;
    readonly documents: string;
  };
  readonly common: {
    readonly addToBasket: string;
    readonly addToList: string;
    readonly quantity: string;
    readonly price: string;
    readonly supplier: string;
    readonly availability: string;
    readonly updated: string;
    readonly notStated: string;
    readonly needsConfirmation: string;
    readonly moq: string;
    readonly orderStep: string;
    readonly minimumOrderValue: string;
    readonly freeDeliveryFrom: string;
    readonly deliveryFee: string;
    readonly deliveryUnknown: string;
    readonly unitPrice: string;
    readonly incomparable: string;
    readonly perSellUnit: string;
    readonly subtotal: string;
    readonly total: string;
    readonly submitDemo: string;
    readonly remove: string;
    readonly confirm: string;
    readonly reject: string;
    readonly compare: string;
    readonly loading: string;
    readonly empty: string;
    readonly error: string;
    readonly stale: string;
    readonly viewDetails: string;
    readonly back: string;
    readonly demoOnly: string;
  };
  readonly catalog: {
    readonly heading: string;
    readonly search: string;
    readonly category: string;
    readonly allCategories: string;
    readonly supplierFilter: string;
    readonly allSuppliers: string;
    readonly sortByUnitPrice: string;
  };
  /** FUL-01 local slice: delivery is a supplier declaration, never a promise. */
  readonly delivery: {
    readonly ariaLabel: string;
    readonly zoneLabel: string;
    readonly feeLabel: string;
    readonly coverageLabel: string;
    readonly zoneUnknown: string;
    readonly feeUnknown: string;
    readonly supplierDeclaration: string;
    readonly freeFrom: string;
    readonly zoneMatch: string;
    readonly zoneNotCovered: string;
    readonly zoneUnknownSelected: string;
    readonly declarationNote: string;
    readonly catalogNote: string;
    readonly reviewNote: string;
    readonly profileNote: string;
    readonly profileDays: string;
    readonly profileWindows: string;
    readonly locationUnknown: string;
    readonly blockedUnknownZone: string;
    readonly blockedNotCovered: string;
  };
  readonly basket: {
    readonly heading: string;
    readonly groupBySupplierIntro: string;
    readonly noDeliveryKnown: string;
    readonly notOneBill: string;
    readonly blockers: string;
    readonly amountToMinimumPrefix: string;
    readonly submitDisabledReason: string;
    readonly reviewCta: string;
    readonly reviewDisabledReason: string;
  };
  /** BUY-SCREENS-01: final review step with exact-version consent. */
  readonly review: {
    readonly heading: string;
    readonly lead: string;
    readonly backToBasket: string;
    readonly locationHeading: string;
    readonly change: string;
    readonly consentTitle: string;
    readonly consentNotice: string;
    readonly consentLabel: string;
    readonly summaryHeading: string;
    readonly positions: string;
    readonly goods: string;
    readonly delivery: string;
    readonly totalWithoutDelivery: string;
    readonly notAPayment: string;
    readonly staleConsent: string;
    readonly noLocation: string;
    readonly noReady: string;
    readonly footerNote: string;
    readonly ready: string;
    readonly needsClarification: string;
    readonly openCatalog: string;
  };
  /** BUY-SCREENS-01: product detail per design handoff. */
  readonly offerDetail: {
    readonly backToCatalog: string;
    readonly availabilityNote: string;
    readonly addDisabledUnknownPrice: string;
    readonly aboutTitle: string;
    readonly aboutBody: string;
    readonly priceUnknown: string;
    readonly perPack: string;
    readonly updatedPrice: string;
    readonly updatedAvailability: string;
    readonly freeThreshold: string;
    readonly notDefined: string;
    readonly notFound: string;
  };
  /** BUY-SCREENS-01: honest empty documents surface. */
  readonly documents: {
    readonly title: string;
    readonly lead: string;
    readonly emptyTitle: string;
    readonly emptyBody: string;
    readonly toOrders: string;
    readonly futureNote: string;
  };
  /** BUY-SCREENS-01: mobile buyer bottom bar + "more" sheet. */
  readonly mobileNav: {
    readonly more: string;
    readonly sheetLabel: string;
    readonly close: string;
    readonly ariaLabel: string;
  };
  /** RECEIVE-01 local slice: passive observation, never a refund or legal act. */
  readonly receiving: {
    readonly title: string;
    readonly note: string;
    readonly noLines: string;
    readonly readOnly: string;
    readonly wrongStage: string;
    readonly recorded: string;
    readonly historyLabel: string;
    readonly correctionNote: string;
    readonly evidenceNote: string;
    readonly noRefundNote: string;
    readonly submit: string;
    readonly recordedBy: string;
    readonly expected: string;
    readonly received: string;
    readonly reasonsLegend: string;
    readonly accepted: string;
    readonly missing: string;
    readonly mismatch: string;
    readonly noReasons: string;
  };
  readonly procurement: {
    readonly heading: string;
    readonly parentLabel: string;
    readonly subordersLabel: string;
    readonly open: string;
    readonly reorder: string;
    readonly timeline: string;
    readonly confirmedVersion: string;
    readonly proposalWasBecame: string;
    readonly accept: string;
    readonly reject: string;
    readonly decisionRecorded: string;
  };
  readonly supplier: {
    readonly heading: string;
    readonly myOffers: string;
    readonly incomingSuborders: string;
    readonly respond: string;
    readonly proposeChange: string;
    readonly confirmNoChange: string;
    readonly updatePrice: string;
    readonly updateAvailability: string;
    readonly importCsv: string;
    readonly draftStorefront: string;
  };
  readonly operator: {
    readonly heading: string;
    readonly readonlyNotice: string;
    readonly queue: string;
  };
  readonly statuses: {
    readonly fulfillment: string;
    readonly agreement: string;
    readonly payment: string;
  };
  /**
   * Public buyer landing. Every claim is about a local, synthetic prototype;
   * nothing here advertises a live marketplace or a real transaction.
   */
  readonly landing: {
    readonly heroBadge: string;
    readonly authLabel: string;
    readonly loginClient: string;
    readonly loginSupplier: string;
    readonly aboutLink: string;
    readonly heroEyebrow: string;
    readonly heroTitle: string;
    readonly heroLead: string;
    readonly ctaCatalog: string;
    readonly ctaAccount: string;
    readonly solvesTitle: string;
    readonly solvesIntro: string;
    readonly solves: readonly { readonly title: string; readonly body: string }[];
    readonly categoriesTitle: string;
    readonly categoriesIntro: string;
    readonly categoryNames: readonly string[];
    readonly categoriesNote: string;
    readonly stepsTitle: string;
    readonly stepsIntro: string;
    readonly steps: readonly { readonly title: string; readonly body: string }[];
    readonly limitsTitle: string;
    readonly limitsIntro: string;
    readonly limits: readonly string[];
  };
  readonly forSuppliers: {
    readonly title: string;
    readonly lead: string;
    readonly values: readonly { readonly title: string; readonly body: string }[];
    readonly stepsTitle: string;
    readonly steps: readonly string[];
    readonly cta: string;
    readonly limitsTitle: string;
    readonly limits: readonly string[];
  };
  readonly about: {
    readonly title: string;
    readonly intro: string;
    readonly points: readonly string[];
    readonly back: string;
  };
  /**
   * The "I am a buyer / I am a supplier" choice is an interface hint for the
   * next step only. It is never sent to the server and never grants a role.
   */
  readonly accountIntent: {
    readonly legend: string;
    readonly buyer: string;
    readonly supplier: string;
    readonly note: string;
    readonly uiOnlyNote: string;
    readonly nextStepTitle: string;
    readonly buyerNextStep: string;
    readonly supplierNextStep: string;
    readonly neutralNextStep: string;
    readonly workspaceBuyerNextStep: string;
    readonly workspaceSupplierNextStep: string;
    readonly workspaceNeutralNextStep: string;
  };
  readonly a11y: {
    readonly skipToContent: string;
    readonly liveRegion: string;
  };
}

const ru: Messages = {
  app: {
    title: "HoReCa Marketplace — демо-прототип",
    subtitle: "Приватный P0-прототип на синтетических данных",
    demoBanner:
      "Демонстрационный режим. Данные вымышленные. Заказы, оплата и сообщения не отправляются.",
  },
  nav: {
    catalog: "Каталог",
    basket: "Корзина",
    lists: "Списки закупок",
    procurement: "Закупки",
    supplier: "Кабинет поставщика",
    operator: "Кабинет оператора",
    audit: "Журнал",
    notifications: "Уведомления",
    documents: "Документы",
  },
  common: {
    addToBasket: "В корзину",
    addToList: "В список",
    quantity: "Количество",
    price: "Цена",
    supplier: "Продавец",
    availability: "Наличие",
    updated: "обновлено",
    notStated: "не указано",
    needsConfirmation: "нужно подтвердить",
    moq: "MOQ (мин. по позиции)",
    orderStep: "Шаг заказа",
    minimumOrderValue: "Минимум заказа поставщика",
    freeDeliveryFrom: "Бесплатная доставка от",
    deliveryFee: "Стоимость доставки",
    deliveryUnknown: "стоимость доставки не указана",
    unitPrice: "Цена за единицу",
    incomparable: "несопоставимо",
    perSellUnit: "за продаваемую единицу",
    subtotal: "Подытог",
    total: "Итого по поставщику",
    submitDemo: "Отправить (демо)",
    remove: "Удалить",
    confirm: "Подтвердить",
    reject: "Отклонить",
    compare: "Сравнить",
    loading: "Загрузка…",
    empty: "Пусто",
    error: "Ошибка",
    stale: "устарело",
    viewDetails: "Подробнее",
    back: "Назад",
    demoOnly: "Демо",
  },
  catalog: {
    heading: "Каталог (демо-данные)",
    search: "Поиск по названию или SKU",
    category: "Категория",
    allCategories: "Все категории",
    supplierFilter: "Поставщик",
    allSuppliers: "Все поставщики",
    sortByUnitPrice: "Сортировать по цене за единицу",
  },
  delivery: {
    ariaLabel: "Условия доставки (заявление поставщика)",
    zoneLabel: "Зона доставки",
    feeLabel: "Стоимость доставки",
    coverageLabel: "Покрытие выбранной точки",
    zoneUnknown: "не указана поставщиком — доставка не обещана",
    feeUnknown: "не указана — итог без доставки, не «бесплатно»",
    supplierDeclaration: "заявление поставщика (демо), не подтверждённый тариф",
    freeFrom: "порог бесплатной доставки",
    zoneMatch: "совпадает с заявленной зоной (демо) — не подтверждение доставки",
    zoneNotCovered: "не входит в заявленные зоны — доставка не покрывает точку",
    zoneUnknownSelected: "поставщик не указал зоны — покрытие не подтверждено",
    declarationNote:
      "Зоны и стоимость — заявление поставщика в демо-данных. Покрытие точки и тариф не подтверждены; доставка не обещана до проверки.",
    catalogNote:
      "В каталоге точка доставки не выбрана: покрытие и стоимость для вашей точки неизвестны. Ниже — только заявление поставщика (демо).",
    reviewNote:
      "Условия доставки в подзаказе не зафиксированы как подтверждённые: это заявление поставщика, а не обещание доставки или тарифа.",
    profileNote:
      "Зоны, дни и окна доставки — заявление поставщика (демо). Это не подтверждение покрытия, тарифа или исполнения.",
    profileDays: "Дни доставки (заявление поставщика, демо)",
    profileWindows: "Окна доставки (заявление поставщика, демо)",
    locationUnknown:
      "Точка доставки не выбрана: зона и стоимость доставки неизвестны, отправка заблокирована.",
    blockedUnknownZone:
      "Зона доставки не подтверждена — такие группы остаются в корзине и не отправляются.",
    blockedNotCovered:
      "Поставщик не доставляет в выбранную зону — такие группы остаются в корзине и не отправляются.",
  },
  basket: {
    heading: "Корзина (разбивается по поставщикам)",
    groupBySupplierIntro:
      "Корзина объединяет позиции для удобства, но перед отправкой делится на независимые подзаказы по поставщикам.",
    noDeliveryKnown: "Итог указан без доставки: стоимость доставки не известна.",
    notOneBill: "Это не единый счёт: каждый поставщик — отдельный подзаказ.",
    blockers: "Проблемы, мешающие отправке",
    amountToMinimumPrefix: "До минимума поставщика осталось",
    submitDisabledReason: "Отправка недоступна, пока есть проблемы.",
    reviewCta: "Проверить закупку",
    reviewDisabledReason: "Нет готовых групп для проверки",
  },
  review: {
    heading: "Проверьте закупку",
    lead: "Единая заявка платформе. Каждая группа сохраняет собственные условия.",
    backToBasket: "Изменить корзину",
    locationHeading: "Куда получаете",
    change: "Изменить",
    consentTitle: "Перед отправкой",
    consentNotice:
      "Уточните покрытие выбранной точки и стоимость доставки каждой группы. Отправка недоступна, пока условия не определены.",
    consentLabel: "Я проверил товары, количество и условия по группам",
    summaryHeading: "Состав закупки",
    positions: "Позиций",
    goods: "Товары",
    delivery: "Доставка",
    totalWithoutDelivery: "Товары, без доставки",
    notAPayment:
      "Это не сумма к оплате. Доставка не включена; подтверждённого заказа ещё нет.",
    staleConsent: "Условия изменились после вашей проверки. Подтвердите их заново.",
    noLocation:
      "Точка доставки не выбрана. Вернитесь в корзину и выберите точку своей организации.",
    noReady:
      "Нет ни одной готовой группы. Устраните причины в корзине и вернитесь к проверке.",
    footerNote: "Никаких списаний, резервов и реальных заявок.",
    ready: "Готово к проверке",
    needsClarification: "Нужны уточнения",
    openCatalog: "Открыть каталог",
  },
  offerDetail: {
    backToCatalog: "Назад в каталог",
    availabilityNote: "Наличие: отдельное наблюдение",
    addDisabledUnknownPrice:
      "Цена по запросу. Уточните условия у поставщика — добавление недоступно.",
    aboutTitle: "О предложении",
    aboutBody:
      "Синтетическое описание товара длительного хранения. Условия хранения и документы качества не подтверждены: реальные характеристики здесь не публикуются.",
    priceUnknown: "Цена по запросу",
    perPack: "за упаковку",
    updatedPrice: "Цена обновлена",
    updatedAvailability: "Наличие обновлено",
    freeThreshold: "Порог бесплатной доставки",
    notDefined: "Не определён",
    notFound: "Предложение не найдено или снято с продажи (демо).",
  },
  documents: {
    title: "Документы",
    lead: "Только документы, относящиеся к вашей организации.",
    emptyTitle: "Документов пока нет",
    emptyBody:
      "В локальном прототипе счета, накладные и реальные файлы не создаются. Завершённая приёмка сама по себе не создаёт документ.",
    toOrders: "К закупкам",
    futureNote:
      "Будущий документ должен показывать тип, номер, дату, сторону и закупку. Пока нет подтверждённого файла, не показывать «Скачать».",
  },
  mobileNav: {
    more: "Ещё",
    sheetLabel: "Остальные разделы",
    close: "Закрыть",
    ariaLabel: "Разделы покупателя",
  },
  receiving: {
    title: "Приёмка и расхождения (демо)",
    note: "Локальная фиксация наблюдения. Это не возврат, не оплата и не юридический акт приёмки; реальные данные не собираются.",
    noLines: "Нет подтверждённых позиций: фиксировать приёмку нечего.",
    readOnly: "Ваша демо-роль не может фиксировать приёмку (только просмотр).",
    wrongStage: "Фиксация приёмки доступна только на этапе «Приёмка».",
    recorded: "Приёмка записана локально (демо).",
    historyLabel: "Записи приёмки (только добавление)",
    correctionNote:
      "Записи не переписываются: исправление добавляется новой записью с причиной.",
    evidenceNote:
      "Доказательства не прикрепляются: в демо сохраняются только количества и коды расхождений.",
    noRefundNote:
      "Фиксация не создаёт возврат, счёт, спор, выплату или подтверждение заказа. Сроки и процедура претензий не выбраны.",
    submit: "Записать приёмку (демо)",
    recordedBy: "Кто записал",
    expected: "Ожидалось",
    received: "Получено",
    reasonsLegend: "Отмеченные расхождения (демо)",
    accepted: "принято (наблюдение)",
    missing: "недостача",
    mismatch: "несоответствие количества",
    noReasons: "расхождения не отмечены",
  },
  procurement: {
    heading: "Закупки",
    parentLabel: "Родительская закупка",
    subordersLabel: "Подзаказы по поставщикам",
    open: "Открыть",
    reorder: "Повторить закупку",
    timeline: "История статусов",
    confirmedVersion: "Подтверждённая версия",
    proposalWasBecame: "Было / Стало",
    accept: "Принять изменение",
    reject: "Отклонить изменение",
    decisionRecorded: "Решение записано",
  },
  supplier: {
    heading: "Кабинет поставщика (демо)",
    myOffers: "Мои предложения",
    incomingSuborders: "Входящие подзаказы",
    respond: "Ответить",
    proposeChange: "Предложить изменение",
    confirmNoChange: "Подтвердить без изменений",
    updatePrice: "Обновить цену",
    updateAvailability: "Обновить наличие",
    importCsv: "Импорт CSV (локально)",
    draftStorefront: "Витрина: черновик (демо), не публикуется",
  },
  operator: {
    heading: "Кабинет оператора (демо)",
    readonlyNotice:
      "Оператор видит только синтетические демо-данные и не может менять условия заказа.",
    queue: "Очередь демо-поставщиков",
  },
  statuses: {
    fulfillment: "Исполнение",
    agreement: "Согласование",
    payment: "Оплата",
  },
  landing: {
    heroBadge: "Beta",
    authLabel: "Вход",
    loginClient: "Войти как клиент",
    loginSupplier: "Войти как поставщик",
    aboutLink: "О проекте",
    heroEyebrow: "HoReCa Marketplace · Beta",
    heroTitle: "Закупки для HoReCa — без хаоса и лишних обещаний",
    heroLead:
      "Каталог, корзина по поставщикам и независимые подзаказы. Проверяемые условия, понятные причины блокировок и честный путь от запроса до решения.",
    ctaCatalog: "Открыть каталог",
    ctaAccount: "Рабочий контур",
    solvesTitle: "Что решает прототип",
    solvesIntro:
      "Не обещаем закупку под ключ — показываем, как выглядят проверяемые данные на каждом шаге.",
    solves: [
      {
        title: "Сопоставимые единицы",
        body: "Продаваемая единица, упаковка, MOQ и шаг заказа разделены. Несопоставимые предложения не смешиваются.",
      },
      {
        title: "Цена и наличие — наблюдения",
        body: "У каждого значения есть время наблюдения. Устарелая или неизвестная цена блокирует отправку и требует явного подтверждения.",
      },
      {
        title: "Один запрос — много веток",
        body: "Родительская закупка объединяет независимые подзаказы поставщиков. Все состояния видны, ни одна ветка не скрывается.",
      },
      {
        title: "Честные границы доставки",
        body: "Неизвестная зона или стоимость остаётся причиной, а не «бесплатно». Заявление поставщика не выдаётся за тариф.",
      },
    ],
    categoriesTitle: "Категории демо-каталога",
    categoriesIntro:
      "Примеры из синтетического набора данных, а не ассортимент реальных компаний.",
    categoryNames: ["Бакалея", "Масла", "Консервация", "Мясо"],
    categoriesNote: "Товары, цены и поставщики вымышлены; внешних данных нет.",
    stepsTitle: "Как это работает",
    stepsIntro: "Четыре шага в демо-контуре. Ни один из них не создаёт реальную сделку.",
    steps: [
      {
        title: "1. Выберите точку",
        body: "Точка покупателя задаёт зону. Покрытие и стоимость доставки — заявление поставщика в демо, а не подтверждённый тариф.",
      },
      {
        title: "2. Соберите корзину",
        body: "Корзина делится по поставщикам; минимум, шаг и свежесть проверяются до отправки.",
      },
      {
        title: "3. Отправьте запрос",
        body: "Создаётся запрос закупки со статусом «отправлено». Это не заказ, не оплата и не резервирование.",
      },
      {
        title: "4. Согласуйте и зафиксируйте",
        body: "Поставщик предлагает новые условия, покупатель явно принимает или отклоняет версию. Приёмка фиксируется только локально.",
      },
    ],
    limitsTitle: "Честные оговорки",
    limitsIntro: "Прототип проверен только локально, на синтетических данных.",
    limits: [
      "Это приватный P0-прототип, а не работающий маркетплейс: реальные заказы, платежи, доставки и уведомления не создаются.",
      "Организации, товары, цены и точки вымышлены; данные не берутся из внешних источников.",
      "Проверки проходят в локальной или эпизодической среде; hosted, staging и production не подключены и не проверены.",
      "Выбор «Я клиент / Я поставщик» в форме — только подсказка интерфейса. Права определяются членством в организации на стороне базы, а не этим выбором.",
      "Прототип не обращается к поставщикам, банкам, государственным или сторонним сервисам.",
    ],
  },
  forSuppliers: {
    title: "Поставщикам",
    lead: "Рабочее место для поставщика: профиль, каталог, заявки и согласование условий. Вход и регистрация не равны модерации или публикации.",
    values: [
      {
        title: "Свои условия",
        body: "Единицы продажи, упаковка, MOQ, шаг заказа, валюта и отдельные отметки времени цены и наличия.",
      },
      {
        title: "Только свои ветки",
        body: "Поставщик видит адресованные ему подзаказы и не видит других поставщиков или buyer-данных.",
      },
      {
        title: "Явные решения",
        body: "Принять, отклонить или предложить новую версию условий — каждое действие с причиной и версией.",
      },
    ],
    stepsTitle: "Как начать",
    steps: [
      "Войдите как поставщик и создайте профиль — он начнётся со статуса «На проверке».",
      "Модератор примет решение в своей очереди; это внутренний статус прототипа, а не сертификация.",
      "Подготовьте предложения и опубликуйте их через разрешённый серверный контракт.",
      "Отвечайте на свои suborders; срок ответа информационный, молчание не меняет условия.",
    ],
    cta: "Войти как поставщик",
    limitsTitle: "Ограничения",
    limits: [
      "Регистрация не означает одобрения: публикация доступна только после модерации.",
      "Оплата, счета, возвраты и реальная доставка в этом среде не выполняются.",
    ],
  },
  about: {
    title: "О проекте",
    intro:
      "HoReCa Marketplace — локальная Beta-среда для проверки продуктовых сценариев. Полномасштабный disclosure собран на этой странице, чтобы не загромождать рабочие экраны.",
    points: [
      "Это приватный прототип, а не работающий маркетплейс: реальные заказы, платежи, доставки и уведомления не создаются.",
      "Организации, товары, цены, точки доставки и поставщики вымышлены; данные не берутся из внешних источников.",
      "Проверки проходят в локальной или эпизодической среде; hosted, staging и production не подключены и не проверены.",
      "Выбор «Я клиент / Я поставщик» — только подсказка интерфейса. Права определяются членством в организации на стороне базы.",
      "Отправка запроса не означает принятого заказа, резервирования наличия, оплаты, счёта или доставки.",
      "Проект не обращается к поставщикам, банкам, государственным или сторонним сервисам.",
    ],
    back: "На главную",
  },
  accountIntent: {
    legend: "Кто вы?",
    buyer: "Я клиент (покупатель)",
    supplier: "Я поставщик",
    note: "Нужно только для подсказки следующего шага. Значение не передаётся на сервер и не меняет права: тип и роль появятся после создания организации и членства.",
    uiOnlyNote: "Этот выбор не является серверной авторизацией.",
    nextStepTitle: "Следующий шаг",
    buyerNextStep:
      "После входа создайте организацию покупателя, добавьте точку доставки и соберите демо-корзину. Запрос закупки останется запросом, а не заказом.",
    supplierNextStep:
      "После входа создайте организацию поставщика и профиль. Он начнётся со статуса «На проверке»; публикация предложений управляется серверными правилами.",
    neutralNextStep:
      "После входа создайте или выберите организацию: её тип и вашу роль назначит база, а не выбор на этой форме.",
    workspaceBuyerNextStep:
      "Следующий шаг: создайте организацию покупателя и добавьте точку доставки.",
    workspaceSupplierNextStep:
      "Следующий шаг: создайте организацию поставщика и профиль; статус проверки назначается базой.",
    workspaceNeutralNextStep:
      "Следующий шаг: создайте организацию — её тип и вашу роль назначит база.",
  },
  a11y: {
    skipToContent: "Перейти к содержимому",
    liveRegion: "Обновления интерфейса",
  },
};

export const MESSAGES: Record<Locale, Messages> = {
  ru,
  // Kazakh is intentionally a partial scaffold; strings fall back to Russian.
  kk: ru,
};

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}

export function defaultLocale(): Locale {
  const env = import.meta.env.VITE_DEFAULT_LOCALE;
  return env === "kk" ? "kk" : "ru";
}
