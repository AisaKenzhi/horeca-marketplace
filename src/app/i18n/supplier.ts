/**
 * Supplier-surface UI copy added by LOC-01.
 *
 * `supplierKk` is a real Kazakh translation of the supplier critical path, still
 * pending a native-speaker review before a live pilot. Keep keys added here
 * mirrored in both locales; missing keys fail the type check by design.
 *
 * Every value is local, synthetic demo copy. Nothing here promises a real
 * delivery, payment or publication.
 */

export interface SupplierMessages {
  readonly common: {
    readonly cabinetEyebrow: string;
    readonly supplierDemoEyebrow: string;
    readonly myCatalog: string;
    readonly allRequests: string;
    readonly draftDemo: string;
    readonly unverifiedDraft: string;
    readonly amountUndefined: string;
    readonly notDefinedF: string;
    readonly notDefinedM: string;
    readonly notSet: string;
    readonly notListed: string;
    readonly notSpecifiedNeutral: string;
    readonly notSpecifiedF: string;
    readonly updatedUnknown: string;
    readonly lineSingular: string;
    readonly linePlural: string;
  };
  readonly overview: {
    readonly title: string;
    readonly description: string;
    readonly summaryAria: string;
    readonly newRequests: string;
    readonly awaitingReplyDemo: string;
    readonly inAssembly: string;
    readonly independentGroups: string;
    readonly needPriceUpdate: string;
    readonly notPublishedAsCurrent: string;
    readonly attentionHeading: string;
    readonly allRequestsLink: string;
    readonly emptyAttention: string;
    readonly statusNew: string;
    readonly statusAwaitingBuyer: string;
    readonly catalogHeading: string;
    readonly offersInDemo: string;
    readonly withStalePrice: string;
    readonly checkOffersLink: string;
    readonly profileHeading: string;
    readonly profileQualityNote: string;
    readonly storefrontNotPublished: string;
    readonly demoSupplier: string;
    readonly openProfileLink: string;
  };
  readonly orders: {
    readonly filterAll: string;
    readonly filterNew: string;
    readonly filterInProgress: string;
    readonly filterDecision: string;
    readonly actionAssembly: string;
    readonly actionReview: string;
    readonly title: string;
    readonly description: string;
    readonly filterAria: string;
    readonly emptyAll: string;
    readonly emptyFiltered: string;
    readonly tableLabel: string;
    readonly colRequest: string;
    readonly colReceived: string;
    readonly colComposition: string;
    readonly colAgreement: string;
    readonly colFulfillment: string;
    readonly colAction: string;
    readonly ownGroupOnly: string;
  };
  readonly orderDetail: {
    readonly quantityError: string;
    readonly priceError: string;
    readonly reasonRequired: string;
    readonly nothingChanged: string;
    readonly revisionSent: string;
    readonly confirmedNoChange: string;
    readonly cancelReason: string;
    readonly cancelled: string;
    readonly titlePrefix: string;
    readonly descGroupPrefix: string;
    readonly positionSingular: string;
    readonly positionPlural: string;
    readonly descRevisionPrefix: string;
    readonly descSuffix: string;
    readonly toAssembly: string;
    readonly responseHeading: string;
    readonly noLines: string;
    readonly pendingRevision: string;
    readonly linesAria: string;
    readonly linesCaption: string;
    readonly colProduct: string;
    readonly colRequested: string;
    readonly colAvailable: string;
    readonly colPricePack: string;
    readonly availableQtyLabelPrefix: string;
    readonly packPriceLabelPrefix: string;
    readonly wasPrefix: string;
    readonly tengeSuffix: string;
    readonly reasonLabel: string;
    readonly reasonPlaceholder: string;
    readonly revisionNotice: string;
    readonly proposeRevisionPrefix: string;
    readonly confirmNoChange: string;
    readonly cancelSuborder: string;
    readonly onlyNewRequest: string;
    readonly noRespondRole: string;
    readonly termsHeading: string;
    readonly goodsInitially: string;
    readonly delivery: string;
    readonly point: string;
    readonly zone: string;
    readonly receivedPrefix: string;
    readonly statusesHeading: string;
    readonly agreement: string;
    readonly fulfillment: string;
    readonly payment: string;
    readonly paymentNotInPrototype: string;
  };
  readonly fulfillment: {
    readonly startPacking: string;
    readonly readyForHandover: string;
    readonly handOverShip: string;
    readonly messagePackingStarted: string;
    readonly messageReady: string;
    readonly messageShipped: string;
    readonly titlePrefix: string;
    readonly description: string;
    readonly compositionHeading: string;
    readonly blockedNotConfirmed: string;
    readonly emptyConfirmed: string;
    readonly compositionAria: string;
    readonly compositionCaption: string;
    readonly colProduct: string;
    readonly colQuantity: string;
    readonly colPricePack: string;
    readonly agreedGoods: string;
    readonly assemblyDisclaimer: string;
    readonly noFurtherTransitions: string;
    readonly noFulfillmentRole: string;
    readonly statusesHeading: string;
    readonly agreement: string;
    readonly fulfillment: string;
    readonly payment: string;
    readonly paymentNotInPrototype: string;
    readonly statusDistinction: string;
  };
  readonly catalog: {
    readonly priceFresh: string;
    readonly priceStale: string;
    readonly availabilityUnconfirmed: string;
    readonly availabilityStalePrefix: string;
    readonly availabilityFresh: string;
    readonly availabilityStale: string;
    readonly availabilityUnknown: string;
    readonly description: string;
    readonly notice: string;
    readonly searchLabel: string;
    readonly searchPlaceholder: string;
    readonly emptyCatalog: string;
    readonly goToImport: string;
    readonly emptySearch: string;
    readonly tableLabel: string;
    readonly colOffer: string;
    readonly colPricePack: string;
    readonly colAvailabilityUpdated: string;
    readonly colPublication: string;
    readonly colAction: string;
    readonly minPrefix: string;
    readonly stepInfix: string;
    readonly edit: string;
    readonly readOnly: string;
  };
  readonly importScreen: {
    readonly title: string;
    readonly descriptionShort: string;
    readonly description: string;
    readonly noAccessNotice: string;
    readonly stepEyebrow: string;
    readonly pasteHeading: string;
    readonly safetyNotice: string;
    readonly csvLabel: string;
    readonly columnsNote: string;
    readonly previewButton: string;
    readonly previewHeading: string;
    readonly badgeApplied: string;
    readonly badgeNothingApplied: string;
    readonly addedSuffix: string;
    readonly updatedSuffix: string;
    readonly unchangedSuffix: string;
    readonly errorsSuffix: string;
    readonly skippedSuffix: string;
    readonly resultAria: string;
    readonly resultCaption: string;
    readonly colRow: string;
    readonly colSku: string;
    readonly colStatus: string;
    readonly colChanges: string;
    readonly colErrors: string;
    readonly statusAdded: string;
    readonly statusUpdated: string;
    readonly statusUnchanged: string;
    readonly statusError: string;
    readonly issueMissingColumns: string;
    readonly issueSkuRequired: string;
    readonly issueUnitsPositive: string;
    readonly issuePackAmountPositive: string;
    readonly issueBaseUnitInvalid: string;
    readonly issuePricePositive: string;
    readonly issuePriceFraction: string;
    readonly issueMoqPositive: string;
    readonly issueStepPositive: string;
    readonly issueAvailabilityInvalid: string;
    readonly changeNewPosition: string;
    readonly changeTitle: string;
    readonly changePrice: string;
    readonly changePriceUnknown: string;
    readonly changeMoq: string;
    readonly changeStep: string;
    readonly errorsPrefix: string;
    readonly errorsSuffixFull: string;
    readonly noChanges: string;
    readonly noErrors: string;
    readonly previewFirst: string;
    readonly fixErrorsTitle: string;
    readonly noChangesTitle: string;
    readonly applySuffix: string;
    readonly appliedPrefix: string;
    readonly appliedSuffix: string;
    readonly safetyHeading: string;
    readonly checkTitle: string;
    readonly checkBody: string;
    readonly compareTitle: string;
    readonly compareBody: string;
    readonly atomicTitle: string;
    readonly atomicBody: string;
    readonly csvPlainNote: string;
  };
  readonly conditions: {
    readonly title: string;
    readonly emptyProfile: string;
    readonly description: string;
    readonly notice: string;
    readonly groupHeading: string;
    readonly minimumLabel: string;
    readonly minimumHint: string;
    readonly freeDeliveryLabel: string;
    readonly freeDeliveryHint: string;
    readonly deliveryFeeLabel: string;
    readonly deliveryFeeHint: string;
    readonly responseWindowLabel: string;
    readonly responseWindowHint: string;
    readonly deliveryDaysLabel: string;
    readonly deliveryWindowsLabel: string;
    readonly offersInCatalog: string;
    readonly notEditableNote: string;
    readonly zonesHeading: string;
    readonly emptyZones: string;
    readonly coverageDemo: string;
    readonly declared: string;
    readonly coverageNote: string;
    readonly cityCoverage: string;
    readonly thresholdHeading: string;
    readonly groupMinimum: string;
    readonly freeDeliveryFrom: string;
    readonly deliveryTariff: string;
  };
  readonly profile: {
    readonly title: string;
    readonly emptyProfile: string;
    readonly description: string;
    readonly publicDataHeading: string;
    readonly nameLabel: string;
    readonly cityCoverageLabel: string;
    readonly categoriesLabel: string;
    readonly contactLabel: string;
    readonly contactNotCollected: string;
    readonly contactHint: string;
    readonly descriptionLabel: string;
    readonly descriptionSample: string;
    readonly editingNote: string;
    readonly reviewHeading: string;
    readonly dataFilled: string;
    readonly syntheticProfile: string;
    readonly operatorReview: string;
    readonly notPerformedInDemo: string;
    readonly decision: string;
    readonly noDecisionYet: string;
    readonly reviewNotice: string;
    readonly nextHeading: string;
    readonly nextNote: string;
    readonly openCatalogLink: string;
  };
  readonly offerEdit: {
    readonly priceValidation: string;
    readonly priceUpdated: string;
    readonly availabilityUpdated: string;
    readonly titlePrefix: string;
    readonly description: string;
    readonly mainHeading: string;
    readonly noEditRole: string;
    readonly productNameLabel: string;
    readonly categoryLabel: string;
    readonly sellUnitLabel: string;
    readonly coefficientLabel: string;
    readonly coefficientHint: string;
    readonly pricePackLabel: string;
    readonly pricePerPrefix: string;
    readonly roundedSuffix: string;
    readonly exactConversionUnavailable: string;
    readonly conversionHint: string;
    readonly minimumLabel: string;
    readonly stepLabel: string;
    readonly availabilityLabel: string;
    readonly availabilityNotSpecified: string;
    readonly inStock: string;
    readonly lowStock: string;
    readonly outOfStock: string;
    readonly onRequest: string;
    readonly priceValidUntilLabel: string;
    readonly savePrice: string;
    readonly saveAvailability: string;
    readonly publicationNotice: string;
    readonly previewHeading: string;
    readonly price: string;
    readonly availability: string;
    readonly priceUpdatedPrefix: string;
    readonly statusFresh: string;
    readonly statusStale: string;
    readonly statusUnknown: string;
    readonly availabilityUpdatedPrefix: string;
    readonly profileQualityNotice: string;
  };
  readonly safeStates: {
    readonly noAccessTitle: string;
    readonly noAccessDescription: string;
    readonly noAccessNotice: string;
    readonly backToSpace: string;
    readonly notFoundTitle: string;
    readonly notFoundMessage: string;
    readonly backToOwnArea: string;
  };
  readonly orderLines: {
    readonly noChanges: string;
    readonly quantityPrefix: string;
    readonly pricePrefix: string;
    readonly tengeSuffix: string;
    readonly proposedPrefix: string;
    readonly pendingBuyerSuffix: string;
    readonly changePendingBuyer: string;
    readonly confirmedByBuyer: string;
    readonly fallbackPosition: string;
  };
}

export const supplierRu: SupplierMessages = {
  common: {
    cabinetEyebrow: "Кабинет поставщика",
    supplierDemoEyebrow: "Поставщик",
    myCatalog: "Мой каталог",
    allRequests: "Все заявки",
    draftDemo: "Черновик",
    unverifiedDraft: "Не проверен · черновик",
    amountUndefined: "Сумма не определена",
    notDefinedF: "Не определена",
    notDefinedM: "Не определён",
    notSet: "Не установлен",
    notListed: "Не указаны",
    notSpecifiedNeutral: "Не указано",
    notSpecifiedF: "Не указана",
    updatedUnknown: "Время обновления неизвестно",
    lineSingular: "строка",
    linePlural: "строк",
  },
  overview: {
    title: "Хороший день для новых заявок",
    description: "Сначала — требующие решения.",
    summaryAria: "Сводка заявок поставщика",
    newRequests: "Новые заявки",
    awaitingReplyDemo: "Ждут ответа",
    inAssembly: "В сборке",
    independentGroups: "Независимые группы",
    needPriceUpdate: "Нужно обновить цены",
    notPublishedAsCurrent: "Не публикуем как актуальные",
    attentionHeading: "Требуют внимания",
    allRequestsLink: "Все заявки →",
    emptyAttention: "Новых заявок нет. Отправьте корзину под ролью покупателя.",
    statusNew: "Новая",
    statusAwaitingBuyer: "Ожидает решения покупателя",
    catalogHeading: "Каталог",
    offersInDemo: "Предложений",
    withStalePrice: "С устаревшей ценой",
    checkOffersLink: "Проверить предложения →",
    profileHeading: "Ваш профиль",
    profileQualityNote: "Проверка профиля и проверка качества товара — разные процессы.",
    storefrontNotPublished: "витрина не опубликована",
    demoSupplier: "Поставщик",
    openProfileLink: "Открыть профиль →",
  },
  orders: {
    filterAll: "Все",
    filterNew: "Новые",
    filterInProgress: "В работе",
    filterDecision: "На согласовании",
    actionAssembly: "Сборка",
    actionReview: "Рассмотреть",
    title: "Заявки",
    description: "Видны только группы вашей организации. Соседние поставщики недоступны.",
    filterAria: "Фильтр заявок поставщика",
    emptyAll: "Входящих заявок нет. Отправьте корзину под ролью покупателя.",
    emptyFiltered: "В этом фильтре заявок нет.",
    tableLabel: "Заявки поставщика",
    colRequest: "Заявка",
    colReceived: "Получена",
    colComposition: "Состав",
    colAgreement: "Согласование",
    colFulfillment: "Исполнение",
    colAction: "Действие",
    ownGroupOnly: "Только ваша группа",
  },
  orderDetail: {
    quantityError: "количество должно быть целым положительным числом.",
    priceError: "цена должна быть целым положительным числом тенге.",
    reasonRequired: "Опишите причину изменения — покупатель увидит её в редакции.",
    nothingChanged:
      "Ничего не изменено. Для подтверждения исходных условий используйте «Подтвердить без изменений».",
    revisionSent: "Редакция отправлена покупателю. Старые условия действуют до решения.",
    confirmedNoChange: "Заявка подтверждена без изменений.",
    cancelReason: "Отменено поставщиком",
    cancelled: "Подзаказ отменён. Это не влияет на соседние группы.",
    titlePrefix: "Заявка ",
    descGroupPrefix: "Только ваша группа · ",
    positionSingular: "позиция",
    positionPlural: "позиции",
    descRevisionPrefix: " · редакция ",
    descSuffix: ". Соседние поставщики недоступны.",
    toAssembly: "К сборке",
    responseHeading: "Ответ по строкам",
    noLines: "В этой группе нет сохранённых строк. Ответить нельзя.",
    pendingRevision:
      "Отправленная редакция ждёт решения покупателя. Ниже показаны предложенные значения, но действуют прежние условия — до принятия новой редакции.",
    linesAria: "Строки заявки",
    linesCaption: "Строки заявки поставщика",
    colProduct: "Товар",
    colRequested: "Запрошено",
    colAvailable: "Доступно (предложение)",
    colPricePack: "Цена за упаковку, ₸",
    availableQtyLabelPrefix: "Доступное количество: ",
    packPriceLabelPrefix: "Цена за упаковку: ",
    wasPrefix: "было ",
    tengeSuffix: " ₸",
    reasonLabel: "Причина изменения",
    reasonPlaceholder:
      "Например: доступно 2 упаковки из 3 — предлагаем уменьшить количество.",
    revisionNotice:
      "Изменение отправляется новой редакцией. До явного согласия покупателя старые условия не заменяются.",
    proposeRevisionPrefix: "Предложить редакцию ",
    confirmNoChange: "Подтвердить без изменений",
    cancelSuborder: "Отменить этот подзаказ",
    onlyNewRequest:
      "Ответ доступен только для новой заявки. Текущая редакция уже отправлена покупателю.",
    noRespondRole: "Ваша роль не может отвечать на подзаказы (только просмотр).",
    termsHeading: "Условия группы",
    goodsInitially: "Товары исходно",
    delivery: "Доставка",
    point: "Точка",
    zone: "Зона",
    receivedPrefix: "Получена: ",
    statusesHeading: "Статусы отдельно",
    agreement: "Согласование",
    fulfillment: "Исполнение",
    payment: "Оплата",
    paymentNotInPrototype: "Не предусмотрена",
  },
  fulfillment: {
    startPacking: "Начать сборку",
    readyForHandover: "Готово к передаче",
    handOverShip: "Передать (отгрузить)",
    messagePackingStarted: "Сборка начата. Это не передача и не доставка.",
    messageReady: "Отмечено «готово к передаче». Это ещё не отгрузка.",
    messageShipped: "Отмечена передача. Получение подтверждает покупатель отдельно.",
    titlePrefix: "Сборка · ",
    description: "Отмечайте только согласованный состав. Передача не равна получению.",
    compositionHeading: "Комплектация",
    blockedNotConfirmed:
      "Сборка недоступна: условия ещё не подтверждены покупателем. Нельзя собирать непринятую редакцию.",
    emptyConfirmed: "Нет подтверждённых позиций: собирать нечего.",
    compositionAria: "Согласованный состав",
    compositionCaption: "Согласованный состав подзаказа",
    colProduct: "Товар",
    colQuantity: "Количество",
    colPricePack: "Цена за упаковку",
    agreedGoods: "Согласованные товары",
    assemblyDisclaimer:
      "Сборка не означает передачу, доставку или оплату. Переходы доступны только после подтверждения согласованных условий.",
    noFurtherTransitions: "Дальнейшие переходы для этого состояния недоступны.",
    noFulfillmentRole: "Ваша роль не может менять исполнение (только просмотр).",
    statusesHeading: "Статусы отдельно",
    agreement: "Согласование",
    fulfillment: "Исполнение",
    payment: "Оплата",
    paymentNotInPrototype: "Не предусмотрена",
    statusDistinction:
      "«Готово к передаче» ≠ «отгружено» ≠ «получено». Приёмку фиксирует покупатель.",
  },
  catalog: {
    priceFresh: "Цена актуальна",
    priceStale: "Цена устарела",
    availabilityUnconfirmed: "Наличие не подтверждено",
    availabilityStalePrefix: "Требует проверки: было «",
    availabilityFresh: "актуально",
    availabilityStale: "устарело — нужно подтвердить",
    availabilityUnknown: "время обновления неизвестно",
    description: "Цена, наличие и публикация — отдельные состояния предложения.",
    notice:
      "Новое предложение добавляется через импорт CSV. Отдельная форма добавления не подключена. Редактирование цены и наличия создаёт новую версию строки; уже отправленная заявка проходит отдельное согласование.",
    searchLabel: "Поиск в каталоге поставщика",
    searchPlaceholder: "Название или SKU",
    emptyCatalog:
      "В каталоге пока нет предложений. Загрузите CSV, чтобы добавить строки.",
    goToImport: "Перейти к импорту",
    emptySearch: "Ничего не нашли. Сбросьте поиск.",
    tableLabel: "Каталог поставщика",
    colOffer: "Предложение",
    colPricePack: "Цена за упаковку",
    colAvailabilityUpdated: "Наличие обновлено",
    colPublication: "Публикация",
    colAction: "Действие",
    minPrefix: "Мин. ",
    stepInfix: " · шаг ",
    edit: "Изменить",
    readOnly: "Только просмотр",
  },
  importScreen: {
    title: "Импорт каталога",
    descriptionShort: "CSV → проверка → сравнение → применение.",
    description:
      "CSV → проверка → сравнение → применение. Никаких молчаливых исправлений.",
    noAccessNotice:
      "Импорт доступен только роли с правом редактирования каталога. Ваша роль может только просматривать каталог.",
    stepEyebrow: "Шаг 1 / 3",
    pasteHeading: "Вставьте CSV",
    safetyNotice:
      "Импорт выполняется локально, ничего не отправляется. Подозрительные значения отклоняются, а не исправляются автоматически. Формулы обезвреживаются, макросы не исполняются. Применение атомарное: при любой ошибке не записывается ничего.",
    csvLabel: "CSV (шаблон уже заполнен примером строки)",
    columnsNote:
      "Колонки: SKU, название, категория, единица продажи, количество единиц, вес/объём, базовая единица, цена, минимум, шаг, наличие.",
    previewButton: "Предпросмотр и проверка",
    previewHeading: "Предпросмотр изменений",
    badgeApplied: "Применено",
    badgeNothingApplied: "Ничего не применено",
    addedSuffix: "новых",
    updatedSuffix: "обновлено",
    unchangedSuffix: "без изменений",
    errorsSuffix: "ошибок",
    skippedSuffix: "пропущено",
    resultAria: "Результат проверки CSV",
    resultCaption: "Результат проверки CSV",
    colRow: "Строка",
    colSku: "SKU",
    colStatus: "Статус",
    colChanges: "Изменения",
    colErrors: "Ошибки",
    statusAdded: "Добавлено",
    statusUpdated: "Обновлено",
    statusUnchanged: "Без изменений",
    statusError: "Ошибка",
    issueMissingColumns: "Отсутствуют обязательные колонки: {columns}",
    issueSkuRequired: "sku: обязательное значение",
    issueUnitsPositive: "units_per_sell_unit: должно быть целым положительным числом",
    issuePackAmountPositive: "pack_amount: должно быть положительным числом",
    issueBaseUnitInvalid: "pack_base_unit: ожидается kg, l или piece",
    issuePricePositive:
      "price_per_sell_unit: должно быть целым положительным числом (тенге)",
    issuePriceFraction:
      "price_per_sell_unit: не принимаем дробную цену без явного подтверждения",
    issueMoqPositive: "moq: должно быть целым положительным числом",
    issueStepPositive: "order_step: должно быть целым положительным числом",
    issueAvailabilityInvalid:
      "availability: ожидается in_stock, low_stock, out_of_stock или on_request",
    changeNewPosition: "новая позиция: {title}, цена {price}",
    changeTitle: "название: «{from}» → «{to}»",
    changePrice: "цена: {from} → {to}",
    changePriceUnknown: "не указана",
    changeMoq: "MOQ: {from} → {to}",
    changeStep: "шаг: {from} → {to}",
    errorsPrefix: "Импорт не применён. Исправьте ошибки в ",
    errorsSuffixFull: " строках. Каталог не меняется.",
    noChanges: "Изменений нет. Повтор файла не создаёт дубликаты.",
    noErrors:
      "Ошибок нет. Применение одной операцией; повтор файла не создаёт дубликаты.",
    previewFirst: "Сначала проверьте CSV. До применения каталог не меняется.",
    fixErrorsTitle: "Сначала исправьте ошибки",
    noChangesTitle: "Нет изменений для применения",
    applySuffix: ": применить",
    appliedPrefix: "Импорт применён локально (задание ",
    appliedSuffix:
      "). Повторный импорт того же файла не создаёт дублей. Данные живут только в этой сессии.",
    safetyHeading: "Без неожиданностей",
    checkTitle: "Проверка",
    checkBody: "Размер, строки, обязательные поля, единицы",
    compareTitle: "Сравнение",
    compareBody: "Новые / обновлённые / без изменений / ошибки",
    atomicTitle: "Атомарное применение",
    atomicBody: "Одна версия каталога без дублей",
    csvPlainNote: "CSV — текст, формулы не исполняются. XLSX и 1С не обещаются.",
  },
  conditions: {
    title: "Условия и зоны",
    emptyProfile: "Профиль поставщика не найден.",
    description: "Покрытие, стоимость и сроки не выводятся друг из друга.",
    notice:
      "Условия поставщика не редактируются здесь: изменение тарифа, порога или зон требует отдельного согласованного шага.",
    groupHeading: "Условия группы",
    minimumLabel: "Минимум группы, ₸",
    minimumHint: "Значение группы; не заменяет MOQ строки.",
    freeDeliveryLabel: "Порог бесплатной доставки",
    freeDeliveryHint: "Не подменять минимумом группы.",
    deliveryFeeLabel: "Стоимость доставки",
    deliveryFeeHint: "Не считать нулём.",
    responseWindowLabel: "Срок ответа",
    responseWindowHint: "Не обещать SLA.",
    deliveryDaysLabel: "Дни доставки",
    deliveryWindowsLabel: "Окна доставки",
    offersInCatalog: "Предложений в каталоге",
    notEditableNote:
      "Изменение условий не подключено. Минимум группы и стоимость доставки остаются разными полями.",
    zonesHeading: "Зоны покрытия",
    emptyZones: "Зоны покрытия не указаны: доставка не определена.",
    coverageDemo: "Покрытие заявлено поставщиком",
    declared: "Заявлено",
    coverageNote:
      "Точный адрес не заменяется названием города. Смена точки у покупателя требует новой проверки покрытия.",
    cityCoverage: "Город / покрытие",
    thresholdHeading: "Порог и минимум — разные вещи",
    groupMinimum: "Минимум группы",
    freeDeliveryFrom: "Бесплатная доставка от",
    deliveryTariff: "Тариф доставки",
  },
  profile: {
    title: "Профиль поставщика",
    emptyProfile: "Профиль поставщика не найден.",
    description: "Состояние профиля отдельно от публикации каталога.",
    publicDataHeading: "Публичные данные",
    nameLabel: "Название",
    cityCoverageLabel: "Город / покрытие",
    categoriesLabel: "Категории",
    contactLabel: "Контакт",
    contactNotCollected: "Не собирается",
    contactHint: "Не вводите реальные контактные данные.",
    descriptionLabel: "Описание",
    descriptionSample: "Поставщик товаров длительного хранения.",
    editingNote:
      "Редактирование профиля не подключено. Реальные контактные и налоговые данные не собираются.",
    reviewHeading: "Проверка профиля",
    dataFilled: "Данные заполнены",
    syntheticProfile: "Профиль поставщика",
    operatorReview: "Проверка оператором",
    notPerformedInDemo: "Не выполнялась",
    decision: "Решение",
    noDecisionYet: "Пока отсутствует",
    reviewNotice:
      "Бейдж «Проверен» не показывается без отдельного решения по профилю. Проверка профиля не подтверждает качество или пищевую безопасность товара.",
    nextHeading: "Что дальше",
    nextNote:
      "Публикация каталога и проверка профиля — разные процессы. Каталог остаётся черновиком.",
    openCatalogLink: "Открыть мой каталог →",
  },
  offerEdit: {
    priceValidation: "Цена должна быть целым положительным числом тенге.",
    priceUpdated: "Цена обновлена. Время наблюдения цены обновлено.",
    availabilityUpdated: "Наличие обновлено. Время наблюдения наличия обновлено.",
    titlePrefix: "Предложение · ",
    description: "Единица продажи, фасовка, минимум и шаг заказа — отдельные поля.",
    mainHeading: "Основные данные",
    noEditRole: "Ваша роль не может редактировать каталог (только просмотр).",
    productNameLabel: "Название товара",
    categoryLabel: "Категория",
    sellUnitLabel: "Единица продажи",
    coefficientLabel: "Точный коэффициент к базовой единице",
    coefficientHint: "Не смешивать с шагом заказа.",
    pricePackLabel: "Цена за упаковку, ₸",
    pricePerPrefix: "Цена за ",
    roundedSuffix: " (округлено)",
    exactConversionUnavailable: "Точный пересчёт недоступен",
    conversionHint: "Вычисляется из цены и точного размера упаковки.",
    minimumLabel: "Минимум, упаковок",
    stepLabel: "Шаг заказа, упаковок",
    availabilityLabel: "Наличие",
    availabilityNotSpecified: "— не указано —",
    inStock: "В наличии",
    lowStock: "Мало",
    outOfStock: "Нет в наличии",
    onRequest: "Под заказ",
    priceValidUntilLabel: "Цена действует до",
    savePrice: "Сохранить цену",
    saveAvailability: "Сохранить наличие",
    publicationNotice:
      "Публикация и отправка на проверку не подключены. Профиль поставщика не проверен, поэтому витрина остаётся черновиком. Изменение названия, SKU или фасовки выполняется через импорт CSV, а не этой формой.",
    previewHeading: "Предпросмотр",
    price: "Цена",
    availability: "Наличие",
    priceUpdatedPrefix: "Цена обновлена: ",
    statusFresh: "актуальна",
    statusStale: "устарела",
    statusUnknown: "неизвестно",
    availabilityUpdatedPrefix: "Наличие обновлено: ",
    profileQualityNotice:
      "Подтверждение бизнес-профиля не подтверждает характеристики, качество или пищевую безопасность товара.",
  },
  safeStates: {
    noAccessTitle: "Нет доступа к этому разделу",
    noAccessDescription: "Раздел доступен только участнику организации-поставщика.",
    noAccessNotice:
      "Ваша роль не является поставщиком. Переключите роль на поставщика или вернитесь в своё пространство.",
    backToSpace: "В своё пространство",
    notFoundTitle: "Объект не найден или недоступен",
    notFoundMessage:
      "Этот объект не принадлежит вашей организации или больше не существует. Чужие ветки и предложения недоступны.",
    backToOwnArea: "Назад в свою область",
  },
  orderLines: {
    noChanges: "Без изменений",
    quantityPrefix: "кол-во ",
    pricePrefix: "цена ",
    tengeSuffix: " ₸",
    proposedPrefix: "Предложено: ",
    pendingBuyerSuffix: " · ждёт решения покупателя",
    changePendingBuyer: "Изменение ждёт решения покупателя",
    confirmedByBuyer: "Подтверждено покупателем",
    fallbackPosition: "Позиция",
  },
};

export const supplierKk: SupplierMessages = {
  common: {
    cabinetEyebrow: "Жеткізуші кабинеті",
    supplierDemoEyebrow: "Жеткізуші",
    myCatalog: "Менің каталогым",
    allRequests: "Барлық өтінімдер",
    draftDemo: "Қаралама",
    unverifiedDraft: "Тексерілмеген · қаралама",
    amountUndefined: "Сома анықталмаған",
    notDefinedF: "Анықталмаған",
    notDefinedM: "Анықталмаған",
    notSet: "Белгіленбеген",
    notListed: "Көрсетілмеген",
    notSpecifiedNeutral: "Көрсетілмеген",
    notSpecifiedF: "Көрсетілмеген",
    updatedUnknown: "Жаңарту уақыты белгісіз",
    lineSingular: "жол",
    linePlural: "жол",
  },
  overview: {
    title: "Жаңа өтінімдерге қолайлы күн",
    description: "Алдымен — шешім қажет ететіндер.",
    summaryAria: "Жеткізуші өтінімдерінің қорытындысы",
    newRequests: "Жаңа өтінімдер",
    awaitingReplyDemo: "Жауап күтуде",
    inAssembly: "Жинақтауда",
    independentGroups: "Тәуелсіз топтар",
    needPriceUpdate: "Бағаларды жаңарту қажет",
    notPublishedAsCurrent: "Өзекті ретінде жарияламаймыз",
    attentionHeading: "Назар аударуды қажет етеді",
    allRequestsLink: "Барлық өтінімдер →",
    emptyAttention: "Жаңа өтінімдер жоқ. Себетті сатып алушы рөлімен жіберіңіз.",
    statusNew: "Жаңа",
    statusAwaitingBuyer: "Сатып алушының шешімін күтуде",
    catalogHeading: "Каталог",
    offersInDemo: "Ұсыныстар",
    withStalePrice: "Ескірген бағамен",
    checkOffersLink: "Ұсыныстарды тексеру →",
    profileHeading: "Сіздің профиліңіз",
    profileQualityNote: "Профильді тексеру мен тауар сапасын тексеру — бөлек процестер.",
    storefrontNotPublished: "витрина жарияланбаған",
    demoSupplier: "Жеткізуші",
    openProfileLink: "Профильді ашу →",
  },
  orders: {
    filterAll: "Барлығы",
    filterNew: "Жаңалар",
    filterInProgress: "Жұмыста",
    filterDecision: "Келісуде",
    actionAssembly: "Жинақтау",
    actionReview: "Қарау",
    title: "Өтінімдер",
    description: "Тек ұйымыңыздың топтары көрінеді. Көршілес жеткізушілерге қолжетімсіз.",
    filterAria: "Жеткізуші өтінімдерінің сүзгісі",
    emptyAll: "Кіріс өтінімдер жоқ. Себетті сатып алушы рөлімен жіберіңіз.",
    emptyFiltered: "Бұл сүзгіде өтінімдер жоқ.",
    tableLabel: "Жеткізуші өтінімдері",
    colRequest: "Өтінім",
    colReceived: "Алынды",
    colComposition: "Құрамы",
    colAgreement: "Келісу",
    colFulfillment: "Орындалу",
    colAction: "Әрекет",
    ownGroupOnly: "Тек сіздің тобыңыз",
  },
  orderDetail: {
    quantityError: "саны бүтін оң сан болуы керек.",
    priceError: "бағасы теңгенің бүтін оң саны болуы керек.",
    reasonRequired: "Өзгеріс себебін жазыңыз — сатып алушы оны редакцияда көреді.",
    nothingChanged:
      "Ештеңе өзгертілмеді. Бастапқы шарттарды растау үшін «Өзгеріссіз растау» түймесін пайдаланыңыз.",
    revisionSent:
      "Редакция сатып алушыға жіберілді. Шешім қабылданғанға дейін ескі шарттар қолданылады.",
    confirmedNoChange: "Өтінім өзгеріссіз расталды.",
    cancelReason: "Жеткізуші тарапынан күші жойылды",
    cancelled: "Қосалқы тапсырыстың күші жойылды. Бұл көршілес топтарға әсер етпейді.",
    titlePrefix: "Өтінім ",
    descGroupPrefix: "Тек сіздің тобыңыз · ",
    positionSingular: "позиция",
    positionPlural: "позиция",
    descRevisionPrefix: " · редакция ",
    descSuffix: ". Көршілес жеткізушілерге қолжетімсіз.",
    toAssembly: "Жинақтауға",
    responseHeading: "Жолдар бойынша жауап",
    noLines: "Бұл топта сақталған жолдар жоқ. Жауап беру мүмкін емес.",
    pendingRevision:
      "Жіберілген редакция сатып алушының шешімін күтуде. Төменде ұсынылған мәндер көрсетілген, бірақ жаңа редакция қабылданғанға дейін бұрынғы шарттар қолданылады.",
    linesAria: "Өтінім жолдары",
    linesCaption: "Жеткізуші өтінімінің жолдары",
    colProduct: "Тауар",
    colRequested: "Сұралды",
    colAvailable: "Қолжетімді (ұсыныс)",
    colPricePack: "Қаптама бағасы, ₸",
    availableQtyLabelPrefix: "Қолжетімді саны: ",
    packPriceLabelPrefix: "Қаптама бағасы: ",
    wasPrefix: "бұрын ",
    tengeSuffix: " ₸",
    reasonLabel: "Өзгеріс себебі",
    reasonPlaceholder: "Мысалы: 3 қаптаманың 2-і қолжетімді — санын азайтуды ұсынамыз.",
    revisionNotice:
      "Өзгеріс жаңа редакция ретінде жіберіледі. Сатып алушы нақты келісім бергенге дейін ескі шарттар ауыстырылмайды.",
    proposeRevisionPrefix: "Редакция ұсыну ",
    confirmNoChange: "Өзгеріссіз растау",
    cancelSuborder: "Осы қосалқы тапсырыстың күшін жою",
    onlyNewRequest:
      "Жауап беру тек жаңа өтінімге қолжетімді. Ағымдағы редакция сатып алушыға жіберілген.",
    noRespondRole: "Сіздің рөліңіз қосалқы тапсырыстарға жауап бере алмайды (тек қарау).",
    termsHeading: "Топ шарттары",
    goodsInitially: "Тауарлар бастапқыда",
    delivery: "Жеткізу",
    point: "Нүкте",
    zone: "Аймақ",
    receivedPrefix: "Алынды: ",
    statusesHeading: "Мәртебелер бөлек",
    agreement: "Келісу",
    fulfillment: "Орындалу",
    payment: "Төлем",
    paymentNotInPrototype: "Қарастырылмаған",
  },
  fulfillment: {
    startPacking: "Жинақтауды бастау",
    readyForHandover: "Тапсыруға дайын",
    handOverShip: "Тапсыру (жөнелту)",
    messagePackingStarted: "Жинақтау басталды. Бұл тапсыру да, жеткізу де емес.",
    messageReady: "«Тапсыруға дайын» деп белгіленді. Бұл әлі жөнелту емес.",
    messageShipped: "Тапсыру белгіленді. Қабылдауды сатып алушы бөлек растайды.",
    titlePrefix: "Жинақтау · ",
    description: "Тек келісілген құрамды белгілеңіз. Тапсыру қабылдауға тең емес.",
    compositionHeading: "Жинақтау құрамы",
    blockedNotConfirmed:
      "Жинақтауға болмайды: шарттарды сатып алушы әлі растаған жоқ. Қабылданбаған редакцияны жинақтауға болмайды.",
    emptyConfirmed: "Расталған позициялар жоқ: жинақтайтын дүние жоқ.",
    compositionAria: "Келісілген құрам",
    compositionCaption: "Қосалқы тапсырыстың келісілген құрамы",
    colProduct: "Тауар",
    colQuantity: "Саны",
    colPricePack: "Қаптама бағасы",
    agreedGoods: "Келісілген тауарлар",
    assemblyDisclaimer:
      "Жинақтау тапсыруды, жеткізуді немесе төлемді білдірмейді. Өтулер тек келісілген шарттар расталғаннан кейін қолжетімді.",
    noFurtherTransitions: "Бұл күй үшін одан әрі өтулер қолжетімсіз.",
    noFulfillmentRole: "Сіздің рөліңіз орындалуды өзгерте алмайды (тек қарау).",
    statusesHeading: "Мәртебелер бөлек",
    agreement: "Келісу",
    fulfillment: "Орындалу",
    payment: "Төлем",
    paymentNotInPrototype: "Қарастырылмаған",
    statusDistinction:
      "«Тапсыруға дайын» ≠ «жөнелтілді» ≠ «қабылданды». Қабылдауды сатып алушы тіркейді.",
  },
  catalog: {
    priceFresh: "Баға өзекті",
    priceStale: "Баға ескірген",
    availabilityUnconfirmed: "Қолжетімділік расталмаған",
    availabilityStalePrefix: "Тексеру қажет: бұрын «",
    availabilityFresh: "өзекті",
    availabilityStale: "ескірген — растау қажет",
    availabilityUnknown: "жаңарту уақыты белгісіз",
    description: "Баға, қолжетімділік және жариялау — ұсыныстың бөлек күйлері.",
    notice:
      "Жаңа ұсыныс CSV импорты арқылы қосылады. Қосуға арналған бөлек нысан қосылмаған. Баға мен қолжетімділікті өңдеу жолдың жаңа нұсқасын жасайды; әлдеқашан жіберілген өтінім бөлек келісуден өтеді.",
    searchLabel: "Жеткізуші каталогынан іздеу",
    searchPlaceholder: "Атауы немесе SKU",
    emptyCatalog: "Каталогта әзірге ұсыныстар жоқ. Жолдарды қосу үшін CSV жүктеңіз.",
    goToImport: "Импортқа өту",
    emptySearch: "Ештеңе табылмады. Іздеуді тазалаңыз.",
    tableLabel: "Жеткізуші каталогы",
    colOffer: "Ұсыныс",
    colPricePack: "Қаптама бағасы",
    colAvailabilityUpdated: "Қолжетімділік жаңартылды",
    colPublication: "Жариялау",
    colAction: "Әрекет",
    minPrefix: "Мин. ",
    stepInfix: " · қадам ",
    edit: "Өзгерту",
    readOnly: "Тек қарау",
  },
  importScreen: {
    title: "Каталог импорты",
    descriptionShort: "CSV → тексеру → салыстыру → қолдану.",
    description: "CSV → тексеру → салыстыру → қолдану. Ешқандай үнсіз түзету жоқ.",
    noAccessNotice:
      "Импорт каталогты өңдеу құқығы бар рөлге ғана қолжетімді. Сіздің рөліңіз каталогты тек қарай алады.",
    stepEyebrow: "1 / 3 қадам",
    pasteHeading: "CSV қойыңыз",
    safetyNotice:
      "Импорт жергілікті орындалады, ештеңе жіберілмейді. Күдікті мәндер автоматты түрде түзетілмейді, қабылданбайды. Формулалар залалсыздандырылады, макролар орындалмайды. Қолдану атомарлы: кез келген қате кезінде ештеңе жазылмайды.",
    csvLabel: "CSV (үлгі мысал жолмен толтырылған)",
    columnsNote:
      "Бағандар: SKU, атауы, санаты, сату бірлігі, бірлік саны, салмағы/көлемі, базалық бірлік, бағасы, минимумы, қадамы, қолжетімділігі.",
    previewButton: "Алдын ала қарау және тексеру",
    previewHeading: "Өзгерістерді алдын ала қарау",
    badgeApplied: "Қолданылды",
    badgeNothingApplied: "Ештеңе қолданылмады",
    addedSuffix: "жаңа",
    updatedSuffix: "жаңартылды",
    unchangedSuffix: "өзгеріссіз",
    errorsSuffix: "қате",
    skippedSuffix: "өткізіп жіберілді",
    resultAria: "CSV тексеру нәтижесі",
    resultCaption: "CSV тексеру нәтижесі",
    colRow: "Жол",
    colSku: "SKU",
    colStatus: "Мәртебе",
    colChanges: "Өзгерістер",
    colErrors: "Қателер",
    statusAdded: "Қосылды",
    statusUpdated: "Жаңартылды",
    statusUnchanged: "Өзгеріссіз",
    statusError: "Қате",
    issueMissingColumns: "Міндетті бағандар жоқ: {columns}",
    issueSkuRequired: "sku: міндетті мән",
    issueUnitsPositive: "units_per_sell_unit: бүтін оң сан болуы керек",
    issuePackAmountPositive: "pack_amount: оң сан болуы керек",
    issueBaseUnitInvalid: "pack_base_unit: kg, l немесе piece күтіледі",
    issuePricePositive: "price_per_sell_unit: бүтін оң сан (теңге) болуы керек",
    issuePriceFraction:
      "price_per_sell_unit: бөлшек бағаны нақты растаусыз қабылдамаймыз",
    issueMoqPositive: "moq: бүтін оң сан болуы керек",
    issueStepPositive: "order_step: бүтін оң сан болуы керек",
    issueAvailabilityInvalid:
      "availability: in_stock, low_stock, out_of_stock немесе on_request күтіледі",
    changeNewPosition: "жаңа позиция: {title}, бағасы {price}",
    changeTitle: "атауы: «{from}» → «{to}»",
    changePrice: "бағасы: {from} → {to}",
    changePriceUnknown: "көрсетілмеген",
    changeMoq: "MOQ: {from} → {to}",
    changeStep: "қадам: {from} → {to}",
    errorsPrefix: "Импорт қолданылмады. ",
    errorsSuffixFull: " жолдағы қателерді түзетіңіз. Каталог өзгермейді.",
    noChanges: "Өзгерістер жоқ. Файлды қайталау көшірме жасамайды.",
    noErrors:
      "Қателер жоқ. Бір операциямен қолданылады; файлды қайталау көшірме жасамайды.",
    previewFirst: "Алдымен CSV-ді тексеріңіз. Қолданғанға дейін каталог өзгермейді.",
    fixErrorsTitle: "Алдымен қателерді түзетіңіз",
    noChangesTitle: "Қолдануға өзгеріс жоқ",
    applySuffix: ": қолдану",
    appliedPrefix: "Импорт жергілікті қолданылды (тапсырма ",
    appliedSuffix:
      "). Сол файлды қайта импорттау көшірме жасамайды. Деректер тек осы сессияда сақталады.",
    safetyHeading: "Күтпеген жағдайсыз",
    checkTitle: "Тексеру",
    checkBody: "Өлшемі, жолдары, міндетті өрістері, бірліктері",
    compareTitle: "Салыстыру",
    compareBody: "Жаңа / жаңартылған / өзгеріссіз / қателер",
    atomicTitle: "Атомарлы қолдану",
    atomicBody: "Көшірмесіз каталогтың бір нұсқасы",
    csvPlainNote: "CSV — мәтін, формулалар орындалмайды. XLSX және 1С уәде етілмейді.",
  },
  conditions: {
    title: "Шарттар мен аймақтар",
    emptyProfile: "Жеткізуші профилі табылмады.",
    description: "Қамту, құны және мерзімдері бірінен екіншісі шығарылмайды.",
    notice:
      "Жеткізуші шарттары мұнда өңделмейді: тарифті, шекті немесе аймақтарды өзгерту бөлек келісілген қадамды талап етеді.",
    groupHeading: "Топ шарттары",
    minimumLabel: "Топ минимумы, ₸",
    minimumHint: "Топ мәні; жолдың MOQ орнын баспайды.",
    freeDeliveryLabel: "Тегін жеткізу шегі",
    freeDeliveryHint: "Топ минимумымен алмастырмау керек.",
    deliveryFeeLabel: "Жеткізу құны",
    deliveryFeeHint: "Нөл деп санамау керек.",
    responseWindowLabel: "Жауап мерзімі",
    responseWindowHint: "SLA-ға уәде бермеу керек.",
    deliveryDaysLabel: "Жеткізу күндері",
    deliveryWindowsLabel: "Жеткізу терезелері",
    offersInCatalog: "Каталогтағы ұсыныстар",
    notEditableNote:
      "Шарттарды өзгерту қосылмаған. Топ минимумы мен жеткізу құны бөлек өрістер болып қалады.",
    zonesHeading: "Қамту аймақтары",
    emptyZones: "Қамту аймақтары көрсетілмеген: жеткізу анықталмаған.",
    coverageDemo: "Қамту жеткізушімен мәлімделген",
    declared: "Мәлімделді",
    coverageNote:
      "Нақты мекенжай қала атауымен алмастырылмайды. Сатып алушыдағы нүктені ауыстыру қамтуды қайта тексеруді талап етеді.",
    cityCoverage: "Қала / қамту",
    thresholdHeading: "Шек пен минимум — әртүрлі нәрселер",
    groupMinimum: "Топ минимумы",
    freeDeliveryFrom: "Тегін жеткізу басталады",
    deliveryTariff: "Жеткізу тарифі",
  },
  profile: {
    title: "Жеткізуші профилі",
    emptyProfile: "Жеткізуші профилі табылмады.",
    description: "Профиль күйі каталогты жариялаудан бөлек.",
    publicDataHeading: "Жария деректер",
    nameLabel: "Атауы",
    cityCoverageLabel: "Қала / қамту",
    categoriesLabel: "Санаттар",
    contactLabel: "Байланыс",
    contactNotCollected: "Жиналмайды",
    contactHint: "Нақты байланыс деректерін енгізбеңіз.",
    descriptionLabel: "Сипаттама",
    descriptionSample: "Ұзақ сақталатын тауарлардың жеткізушісі.",
    editingNote:
      "Профильді өңдеу қосылмаған. Нақты байланыс және салық деректері жиналмайды.",
    reviewHeading: "Профильді тексеру",
    dataFilled: "Деректер толтырылған",
    syntheticProfile: "Жеткізуші профилі",
    operatorReview: "Оператор тексеруі",
    notPerformedInDemo: "Орындалмады",
    decision: "Шешім",
    noDecisionYet: "Әзірге жоқ",
    reviewNotice:
      "«Тексерілген» белгісі профиль бойынша бөлек шешімсіз көрсетілмейді. Профильді тексеру тауардың сапасын немесе тағамдық қауіпсіздігін растамайды.",
    nextHeading: "Әрі қарай не болады",
    nextNote:
      "Каталогты жариялау мен профильді тексеру — бөлек процестер. Каталог қаралама болып қалады.",
    openCatalogLink: "Менің каталогымды ашу →",
  },
  offerEdit: {
    priceValidation: "Баға теңгенің бүтін оң саны болуы керек.",
    priceUpdated: "Баға жаңартылды. Бағаны бақылау уақыты жаңартылды.",
    availabilityUpdated:
      "Қолжетімділік жаңартылды. Қолжетімділікті бақылау уақыты жаңартылды.",
    titlePrefix: "Ұсыныс · ",
    description: "Сату бірлігі, қаптама, минимум және тапсырыс қадамы — бөлек өрістер.",
    mainHeading: "Негізгі деректер",
    noEditRole: "Сіздің рөліңіз каталогты өңдей алмайды (тек қарау).",
    productNameLabel: "Тауар атауы",
    categoryLabel: "Санат",
    sellUnitLabel: "Сату бірлігі",
    coefficientLabel: "Базалық бірлікке нақты коэффициент",
    coefficientHint: "Тапсырыс қадамымен араластырмау керек.",
    pricePackLabel: "Қаптама бағасы, ₸",
    pricePerPrefix: "Бағасы ",
    roundedSuffix: " (дөңгелектенген)",
    exactConversionUnavailable: "Нақты қайта есептеу қолжетімсіз",
    conversionHint: "Баға мен қаптаманың нақты өлшемінен есептеледі.",
    minimumLabel: "Минимум, қаптама",
    stepLabel: "Тапсырыс қадамы, қаптама",
    availabilityLabel: "Қолжетімділік",
    availabilityNotSpecified: "— көрсетілмеген —",
    inStock: "Қолда бар",
    lowStock: "Аз",
    outOfStock: "Қолда жоқ",
    onRequest: "Тапсырыс бойынша",
    priceValidUntilLabel: "Баға мына уақытқа дейін",
    savePrice: "Бағаны сақтау",
    saveAvailability: "Қолжетімділікті сақтау",
    publicationNotice:
      "Жариялау және тексеруге жіберу қосылмаған. Жеткізуші профилі тексерілмеген, сондықтан витрина қаралама болып қалады. Атауын, SKU немесе қаптаманы өзгерту осы нысан арқылы емес, CSV импорты арқылы орындалады.",
    previewHeading: "Алдын ала қарау",
    price: "Баға",
    availability: "Қолжетімділік",
    priceUpdatedPrefix: "Баға жаңартылды: ",
    statusFresh: "өзекті",
    statusStale: "ескірген",
    statusUnknown: "белгісіз",
    availabilityUpdatedPrefix: "Қолжетімділік жаңартылды: ",
    profileQualityNotice:
      "Бизнес-профильді растау тауардың сипаттамаларын, сапасын немесе тағамдық қауіпсіздігін растамайды.",
  },
  safeStates: {
    noAccessTitle: "Бұл бөлімге қолжетімділік жоқ",
    noAccessDescription: "Бөлім тек жеткізуші ұйымының қатысушысына қолжетімді.",
    noAccessNotice:
      "Сіздің рөліңіз жеткізуші емес. Рөлді жеткізушіге ауыстырыңыз немесе өз кеңістігіңізге оралыңыз.",
    backToSpace: "Өз кеңістігіме",
    notFoundTitle: "Нысан табылмады немесе қолжетімсіз",
    notFoundMessage:
      "Бұл нысан сіздің ұйымыңызға тиесілі емес немесе енді жоқ. Бөгде тармақтар мен ұсыныстар қолжетімсіз.",
    backToOwnArea: "Өз аймағыма қайту",
  },
  orderLines: {
    noChanges: "Өзгеріссіз",
    quantityPrefix: "саны ",
    pricePrefix: "бағасы ",
    tengeSuffix: " ₸",
    proposedPrefix: "Ұсынылды: ",
    pendingBuyerSuffix: " · сатып алушының шешімін күтуде",
    changePendingBuyer: "Өзгеріс сатып алушының шешімін күтуде",
    confirmedByBuyer: "Сатып алушы растады",
    fallbackPosition: "Позиция",
  },
};

export const supplierEn: SupplierMessages = {
  common: {
    cabinetEyebrow: "Supplier workspace",
    supplierDemoEyebrow: "Supplier",
    myCatalog: "My catalog",
    allRequests: "All requests",
    draftDemo: "Draft",
    unverifiedDraft: "Unverified · draft",
    amountUndefined: "Amount not determined",
    notDefinedF: "Not defined",
    notDefinedM: "Not defined",
    notSet: "Not set",
    notListed: "Not listed",
    notSpecifiedNeutral: "Not specified",
    notSpecifiedF: "Not specified",
    updatedUnknown: "Update time unknown",
    lineSingular: "line",
    linePlural: "lines",
  },
  overview: {
    title: "A good day for new requests",
    description: "Decisions first.",
    summaryAria: "Supplier request summary",
    newRequests: "New requests",
    awaitingReplyDemo: "Awaiting reply",
    inAssembly: "In assembly",
    independentGroups: "Independent groups",
    needPriceUpdate: "Prices need updating",
    notPublishedAsCurrent: "Not published as current",
    attentionHeading: "Needs attention",
    allRequestsLink: "All requests →",
    emptyAttention: "No new requests. Submit a cart under the buyer role.",
    statusNew: "New",
    statusAwaitingBuyer: "Awaiting buyer decision",
    catalogHeading: "Catalog",
    offersInDemo: "Offers",
    withStalePrice: "With stale price",
    checkOffersLink: "Check offers →",
    profileHeading: "Your profile",
    profileQualityNote:
      "Profile verification and product quality checks are separate processes.",
    storefrontNotPublished: "storefront not published",
    demoSupplier: "Supplier",
    openProfileLink: "Open profile →",
  },
  orders: {
    filterAll: "All",
    filterNew: "New",
    filterInProgress: "In progress",
    filterDecision: "Pending agreement",
    actionAssembly: "Assembly",
    actionReview: "Review",
    title: "Requests",
    description:
      "Only your organization's groups are visible. Neighbouring suppliers are not accessible.",
    filterAria: "Supplier request filter",
    emptyAll: "No incoming requests. Submit a cart under the buyer role.",
    emptyFiltered: "No requests in this filter.",
    tableLabel: "Supplier requests",
    colRequest: "Request",
    colReceived: "Received",
    colComposition: "Composition",
    colAgreement: "Agreement",
    colFulfillment: "Fulfillment",
    colAction: "Action",
    ownGroupOnly: "Your group only",
  },
  orderDetail: {
    quantityError: "quantity must be a positive whole number.",
    priceError: "price must be a positive whole number of tenge.",
    reasonRequired:
      "Describe the reason for the change — the buyer will see it in the revision.",
    nothingChanged:
      "Nothing changed. To confirm the original terms, use “Confirm unchanged”.",
    revisionSent:
      "Revision sent to the buyer. The previous terms apply until a decision.",
    confirmedNoChange: "Request confirmed unchanged.",
    cancelReason: "Cancelled by supplier",
    cancelled: "Suborder cancelled. This does not affect neighbouring groups.",
    titlePrefix: "Request ",
    descGroupPrefix: "Your group only · ",
    positionSingular: "item",
    positionPlural: "items",
    descRevisionPrefix: " · revision ",
    descSuffix: ". Neighbouring suppliers are not accessible.",
    toAssembly: "To assembly",
    responseHeading: "Line-by-line response",
    noLines: "This group has no saved lines. A response is not possible.",
    pendingRevision:
      "The sent revision is awaiting the buyer's decision. The proposed values are shown below, but the previous terms apply until the new revision is accepted.",
    linesAria: "Request lines",
    linesCaption: "Supplier request lines",
    colProduct: "Product",
    colRequested: "Requested",
    colAvailable: "Available (offer)",
    colPricePack: "Price per pack, ₸",
    availableQtyLabelPrefix: "Available quantity: ",
    packPriceLabelPrefix: "Price per pack: ",
    wasPrefix: "was ",
    tengeSuffix: " ₸",
    reasonLabel: "Reason for change",
    reasonPlaceholder:
      "For example: 2 of 3 packs available — we suggest reducing the quantity.",
    revisionNotice:
      "The change is sent as a new revision. Until the buyer explicitly agrees, the previous terms are not replaced.",
    proposeRevisionPrefix: "Propose revision ",
    confirmNoChange: "Confirm unchanged",
    cancelSuborder: "Cancel this suborder",
    onlyNewRequest:
      "A response is available only for a new request. The current revision has already been sent to the buyer.",
    noRespondRole: "Your role cannot respond to suborders (view only).",
    termsHeading: "Group terms",
    goodsInitially: "Goods initially",
    delivery: "Delivery",
    point: "Location",
    zone: "Zone",
    receivedPrefix: "Received: ",
    statusesHeading: "Statuses separately",
    agreement: "Agreement",
    fulfillment: "Fulfillment",
    payment: "Payment",
    paymentNotInPrototype: "Not connected",
  },
  fulfillment: {
    startPacking: "Start assembly",
    readyForHandover: "Ready for handover",
    handOverShip: "Hand over (ship)",
    messagePackingStarted: "Assembly started. This is not handover or delivery.",
    messageReady: "Marked “ready for handover”. This is not shipping yet.",
    messageShipped: "Handover marked. The buyer confirms receipt separately.",
    titlePrefix: "Assembly · ",
    description: "Mark only the agreed composition. Handover is not the same as receipt.",
    compositionHeading: "Composition",
    blockedNotConfirmed:
      "Assembly unavailable: the buyer has not confirmed the terms yet. An unaccepted revision cannot be assembled.",
    emptyConfirmed: "No confirmed items: nothing to assemble.",
    compositionAria: "Agreed composition",
    compositionCaption: "Agreed suborder composition",
    colProduct: "Product",
    colQuantity: "Quantity",
    colPricePack: "Price per pack",
    agreedGoods: "Agreed goods",
    assemblyDisclaimer:
      "Assembly does not mean handover, delivery or payment. Transitions are available only after the agreed terms are confirmed.",
    noFurtherTransitions: "No further transitions are available for this state.",
    noFulfillmentRole: "Your role cannot change fulfillment (view only).",
    statusesHeading: "Statuses separately",
    agreement: "Agreement",
    fulfillment: "Fulfillment",
    payment: "Payment",
    paymentNotInPrototype: "Not connected",
    statusDistinction:
      "“Ready for handover” ≠ “shipped” ≠ “received”. The buyer records receipt.",
  },
  catalog: {
    priceFresh: "Price current",
    priceStale: "Price stale",
    availabilityUnconfirmed: "Availability unconfirmed",
    availabilityStalePrefix: "Needs checking: was “",
    availabilityFresh: "current",
    availabilityStale: "stale — confirmation needed",
    availabilityUnknown: "update time unknown",
    description: "Price, availability and publication are separate offer states.",
    notice:
      "A new offer is added through CSV import. A separate add form is not connected. Editing price and availability creates a new version of the line; an already submitted request goes through separate agreement.",
    searchLabel: "Search supplier catalog",
    searchPlaceholder: "Name or SKU",
    emptyCatalog: "The catalog has no offers yet. Upload a CSV to add lines.",
    goToImport: "Go to import",
    emptySearch: "Nothing found. Clear the search.",
    tableLabel: "Supplier catalog",
    colOffer: "Offer",
    colPricePack: "Price per pack",
    colAvailabilityUpdated: "Availability updated",
    colPublication: "Publication",
    colAction: "Action",
    minPrefix: "Min. ",
    stepInfix: " · step ",
    edit: "Edit",
    readOnly: "View only",
  },
  importScreen: {
    title: "Catalog import",
    descriptionShort: "CSV → check → compare → apply.",
    description: "CSV → check → compare → apply. No silent fixes.",
    noAccessNotice:
      "Import is available only to a role with catalog editing rights. Your role can only view the catalog.",
    stepEyebrow: "Step 1 / 3",
    pasteHeading: "Paste CSV",
    safetyNotice:
      "Import runs locally; nothing is sent. Suspicious values are rejected rather than fixed automatically. Formulas are neutralised and macros are not executed. Apply is atomic: if there is any error, nothing is written.",
    csvLabel: "CSV (the template is pre-filled with a sample row)",
    columnsNote:
      "Columns: SKU, name, category, sell unit, unit count, weight/volume, base unit, price, minimum, step, availability.",
    previewButton: "Preview and check",
    previewHeading: "Preview changes",
    badgeApplied: "Applied",
    badgeNothingApplied: "Nothing applied",
    addedSuffix: "new",
    updatedSuffix: "updated",
    unchangedSuffix: "unchanged",
    errorsSuffix: "errors",
    skippedSuffix: "skipped",
    resultAria: "CSV check result",
    resultCaption: "CSV check result",
    colRow: "Row",
    colSku: "SKU",
    colStatus: "Status",
    colChanges: "Changes",
    colErrors: "Errors",
    statusAdded: "Added",
    statusUpdated: "Updated",
    statusUnchanged: "Unchanged",
    statusError: "Error",
    issueMissingColumns: "Missing required columns: {columns}",
    issueSkuRequired: "sku: required value",
    issueUnitsPositive: "units_per_sell_unit: must be a positive whole number",
    issuePackAmountPositive: "pack_amount: must be a positive number",
    issueBaseUnitInvalid: "pack_base_unit: expected kg, l or piece",
    issuePricePositive: "price_per_sell_unit: must be a positive whole number (tenge)",
    issuePriceFraction:
      "price_per_sell_unit: fractional prices are not accepted without explicit confirmation",
    issueMoqPositive: "moq: must be a positive whole number",
    issueStepPositive: "order_step: must be a positive whole number",
    issueAvailabilityInvalid:
      "availability: expected in_stock, low_stock, out_of_stock or on_request",
    changeNewPosition: "new item: {title}, price {price}",
    changeTitle: "name: “{from}” → “{to}”",
    changePrice: "price: {from} → {to}",
    changePriceUnknown: "not specified",
    changeMoq: "MOQ: {from} → {to}",
    changeStep: "step: {from} → {to}",
    errorsPrefix: "Import not applied. Fix errors in ",
    errorsSuffixFull: " rows. The catalog is not changed.",
    noChanges: "No changes. Re-uploading the file does not create duplicates.",
    noErrors:
      "No errors. Applied in one operation; re-uploading the file does not create duplicates.",
    previewFirst: "Check the CSV first. The catalog is not changed until apply.",
    fixErrorsTitle: "Fix the errors first",
    noChangesTitle: "No changes to apply",
    applySuffix: ": apply",
    appliedPrefix: "Import applied locally (job ",
    appliedSuffix:
      "). Re-importing the same file does not create duplicates. Data lives only in this session.",
    safetyHeading: "No surprises",
    checkTitle: "Check",
    checkBody: "Size, rows, required fields, units",
    compareTitle: "Compare",
    compareBody: "New / updated / unchanged / errors",
    atomicTitle: "Atomic apply",
    atomicBody: "One catalog version without duplicates",
    csvPlainNote: "CSV is text; formulas are not executed. XLSX and 1C are not promised.",
  },
  conditions: {
    title: "Terms and zones",
    emptyProfile: "Supplier profile not found.",
    description: "Coverage, cost and lead times are not derived from one another.",
    notice:
      "Supplier terms are not edited here: changing the tariff, threshold or zones requires a separate agreed step.",
    groupHeading: "Group terms",
    minimumLabel: "Group minimum, ₸",
    minimumHint: "A group value; it does not replace the line MOQ.",
    freeDeliveryLabel: "Free delivery threshold",
    freeDeliveryHint: "Do not substitute it with the group minimum.",
    deliveryFeeLabel: "Delivery fee",
    deliveryFeeHint: "Do not treat it as zero.",
    responseWindowLabel: "Response window",
    responseWindowHint: "Do not promise an SLA.",
    deliveryDaysLabel: "Delivery days",
    deliveryWindowsLabel: "Delivery windows",
    offersInCatalog: "Offers in catalog",
    notEditableNote:
      "Changing terms is not connected. The group minimum and delivery fee remain separate fields.",
    zonesHeading: "Coverage zones",
    emptyZones: "No coverage zones specified: delivery is not defined.",
    coverageDemo: "Coverage declared by supplier",
    declared: "Declared",
    coverageNote:
      "An exact address is not replaced by a city name. Changing the buyer's location requires a new coverage check.",
    cityCoverage: "City / coverage",
    thresholdHeading: "Threshold and minimum are different things",
    groupMinimum: "Group minimum",
    freeDeliveryFrom: "Free delivery from",
    deliveryTariff: "Delivery tariff",
  },
  profile: {
    title: "Supplier profile",
    emptyProfile: "Supplier profile not found.",
    description: "Profile status is separate from catalog publication.",
    publicDataHeading: "Public data",
    nameLabel: "Name",
    cityCoverageLabel: "City / coverage",
    categoriesLabel: "Categories",
    contactLabel: "Contact",
    contactNotCollected: "Not collected",
    contactHint: "Do not enter real contact details.",
    descriptionLabel: "Description",
    descriptionSample: "Supplier of long-life goods.",
    editingNote:
      "Profile editing is not connected. Real contact and tax data are not collected.",
    reviewHeading: "Profile review",
    dataFilled: "Data filled in",
    syntheticProfile: "Supplier profile",
    operatorReview: "Operator review",
    notPerformedInDemo: "Not performed",
    decision: "Decision",
    noDecisionYet: "None yet",
    reviewNotice:
      "The “Verified” badge is not shown without a separate profile decision. Profile verification does not confirm product quality or food safety.",
    nextHeading: "What's next",
    nextNote:
      "Catalog publication and profile verification are separate processes. The catalog remains a draft.",
    openCatalogLink: "Open my catalog →",
  },
  offerEdit: {
    priceValidation: "Price must be a positive whole number of tenge.",
    priceUpdated: "Price updated. The price observation time was updated.",
    availabilityUpdated:
      "Availability updated. The availability observation time was updated.",
    titlePrefix: "Offer · ",
    description: "Sell unit, pack size, minimum and order step are separate fields.",
    mainHeading: "Main details",
    noEditRole: "Your role cannot edit the catalog (view only).",
    productNameLabel: "Product name",
    categoryLabel: "Category",
    sellUnitLabel: "Sell unit",
    coefficientLabel: "Exact coefficient to base unit",
    coefficientHint: "Do not confuse it with the order step.",
    pricePackLabel: "Price per pack, ₸",
    pricePerPrefix: "Price per ",
    roundedSuffix: " (rounded)",
    exactConversionUnavailable: "Exact conversion unavailable",
    conversionHint: "Calculated from the price and the exact pack size.",
    minimumLabel: "Minimum, packs",
    stepLabel: "Order step, packs",
    availabilityLabel: "Availability",
    availabilityNotSpecified: "— not specified —",
    inStock: "In stock",
    lowStock: "Low",
    outOfStock: "Out of stock",
    onRequest: "On request",
    priceValidUntilLabel: "Price valid until",
    savePrice: "Save price",
    saveAvailability: "Save availability",
    publicationNotice:
      "Publication and submission for review are not connected. The supplier profile is not verified, so the storefront remains a draft. Changing the name, SKU or pack size is done through CSV import, not this form.",
    previewHeading: "Preview",
    price: "Price",
    availability: "Availability",
    priceUpdatedPrefix: "Price updated: ",
    statusFresh: "current",
    statusStale: "stale",
    statusUnknown: "unknown",
    availabilityUpdatedPrefix: "Availability updated: ",
    profileQualityNotice:
      "Confirming the business profile does not confirm the product's characteristics, quality or food safety.",
  },
  safeStates: {
    noAccessTitle: "No access to this section",
    noAccessDescription:
      "This section is available only to a member of the supplier organization.",
    noAccessNotice:
      "Your role is not a supplier. Switch to the supplier role or return to your workspace.",
    backToSpace: "Back to my workspace",
    notFoundTitle: "Object not found or unavailable",
    notFoundMessage:
      "This object does not belong to your organization or no longer exists. Other branches and offers are not accessible.",
    backToOwnArea: "Back to my area",
  },
  orderLines: {
    noChanges: "Unchanged",
    quantityPrefix: "qty ",
    pricePrefix: "price ",
    tengeSuffix: " ₸",
    proposedPrefix: "Proposed: ",
    pendingBuyerSuffix: " · awaiting buyer decision",
    changePendingBuyer: "Change awaiting buyer decision",
    confirmedByBuyer: "Confirmed by buyer",
    fallbackPosition: "Item",
  },
};
