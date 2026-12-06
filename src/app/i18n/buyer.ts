/**
 * Buyer-surface UI copy added by LOC-01.
 *
 * `buyerKk` is a real Kazakh translation of the buyer critical path, still
 * pending a native-speaker review before a live pilot. Keep keys added here
 * mirrored in both locales; missing keys fail the type check by design.
 */

export interface BuyerMessages {
  /** Copy reused by more than one buyer screen. */
  readonly shared: {
    readonly selected: string;
    readonly suborderAriaLabel: string;
    readonly supplySource: string;
    readonly zoneWord: string;
    readonly quantityAria: string;
    readonly decreaseAria: string;
    readonly increaseAria: string;
    readonly problemArchived: string;
    readonly problemPriceStale: string;
    readonly problemPriceMissing: string;
    readonly freeBecauseThreshold: string;
    readonly insufficientRights: string;
    readonly roleCannotSubmit: string;
    readonly locationMetaSuffix: string;
    readonly locationNotSpecified: string;
    readonly positionColumn: string;
    readonly addedToBasket: string;
    readonly roundedSuffix: string;
  };
  readonly catalog: {
    readonly priceOnRequest: string;
    readonly minStep: string;
    readonly snapshotAge: string;
    readonly deliveryTerms: string;
    readonly clarifyTerms: string;
    readonly eyebrow: string;
    readonly lead: string;
    readonly searchLabel: string;
    readonly searchPlaceholder: string;
    readonly sortLabel: string;
    readonly sortFresh: string;
    readonly sortUnitPrice: string;
    readonly categoriesLabel: string;
    readonly allProducts: string;
    readonly hideFilters: string;
    readonly filters: string;
    readonly filterSelected: string;
    readonly filtersLabel: string;
    readonly supplierGroup: string;
    readonly allSuppliers: string;
    readonly locationGroup: string;
    readonly locationNotChosen: string;
    readonly coverageNote: string;
    readonly resultsSuffix: string;
    readonly empty: string;
    readonly resetFilters: string;
  };
  readonly basket: {
    readonly eyebrow: string;
    readonly empty: string;
    readonly locationLabel: string;
    readonly locationPlaceholder: string;
    readonly deliveryCheckNote: string;
    readonly minimumReached: string;
    readonly minimumReachedGroup: string;
    readonly unknownDeliveryNotice: string;
    readonly requiresClarification: string;
    readonly notPaymentNote: string;
    readonly chooseLocationFirst: string;
    readonly submitScopeNote: string;
  };
  readonly review: {
    readonly empty: string;
    readonly eyebrow: string;
    readonly fixHeldNote: string;
  };
  readonly offerDetail: {
    readonly observedUnknown: string;
    readonly invalidQuantity: string;
    readonly belowMoq: string;
    readonly stepMultiple: string;
    readonly eyebrow: string;
    readonly priceAndTerms: string;
    readonly roleCannotEditBasket: string;
    readonly deliveryAvailabilityNote: string;
  };
  readonly lists: {
    readonly positionOne: string;
    readonly positionFew: string;
    readonly positionMany: string;
    readonly supplierOne: string;
    readonly supplierFew: string;
    readonly supplierMany: string;
    readonly unavailablePositionsOne: string;
    readonly unavailablePositionsFew: string;
    readonly unavailablePositionsMany: string;
    readonly positionUnavailableTemplate: string;
  };
  readonly procurement: {
    readonly eyebrow: string;
    readonly parentEyebrow: string;
    readonly empty: string;
    readonly dateUnknown: string;
    readonly readOnlyNotice: string;
    readonly statuses: {
      readonly draft: string;
      readonly awaiting_supplier: string;
      readonly awaiting_buyer_decision: string;
      readonly confirmed: string;
      readonly partially_confirmed: string;
      readonly rejected: string;
      readonly expired: string;
      readonly cancelled: string;
    };
  };
  readonly procurementDetail: {
    readonly notFound: string;
    readonly timelineSubmitted: string;
    readonly localExample: string;
    readonly newRevision: string;
    readonly originalRequest: string;
    readonly revisionWord: string;
    readonly revisionWordLower: string;
    readonly buyerRole: string;
    readonly decisionAccepted: string;
    readonly decisionRejected: string;
    readonly fulfillmentPrefix: string;
    readonly fulfillmentDetail: string;
    readonly reorderReplayed: string;
    readonly reorderFlaggedTemplate: string;
    readonly reorderCreatedTemplate: string;
    readonly headingPrefix: string;
    readonly noticeProposal: string;
    readonly noticeAccepted: string;
    readonly noticeConfirmed: string;
    readonly noticeRejected: string;
    readonly sourcePrefix: string;
    readonly sourceSuffix: string;
    readonly versionPrefix: string;
    readonly deliveryLocationPrefix: string;
    readonly notChosenDemo: string;
    readonly sellerPrefix: string;
    readonly confirmedLinesCaption: string;
    readonly columnQuantityShort: string;
    readonly columnPrice: string;
    readonly columnAmount: string;
    readonly columnQuantity: string;
    readonly columnPricePerPack: string;
    readonly proposalPrefix: string;
    readonly revisionApplyNote: string;
    readonly outcomeAccepted: string;
    readonly outcomeRejected: string;
    readonly siblingNote: string;
    readonly receivingPrefix: string;
    readonly fulfillmentNote: string;
    readonly notPaymentTitle: string;
    readonly notPaymentBody: string;
    readonly demoNotice: string;
    readonly goodsOfGroup: string;
    readonly unknownGoodsNotice: string;
    readonly cancelReason: string;
    readonly rejectReason: string;
  };
  readonly receiving: {
    readonly positionColumn: string;
    readonly discrepancy: {
      readonly shortage: string;
      readonly wrong_item: string;
      readonly unapproved_substitution: string;
      readonly damaged: string;
      readonly expired: string;
      readonly temperature: string;
      readonly delay: string;
    };
  };
  readonly team: {
    readonly roles: {
      readonly owner: string;
      readonly admin: string;
      readonly buyer: string;
      readonly viewer: string;
      readonly receiver: string;
    };
  };
}

export const buyerRu: BuyerMessages = {
  shared: {
    selected: "Выбрана",
    suborderAriaLabel: "Подзаказ",
    supplySource: "· источник поставки",
    zoneWord: "зона",
    quantityAria: "Количество",
    decreaseAria: "Уменьшить",
    increaseAria: "Увеличить",
    problemArchived: "Позиция снята с продажи",
    problemPriceStale: "Цена устарела — подтвердите",
    problemPriceMissing: "Цена не указана",
    freeBecauseThreshold: "бесплатно (достигнут порог)",
    insufficientRights: "Недостаточно прав для этой роли",
    roleCannotSubmit: "Ваша роль не может отправлять закупки (только просмотр/приёмка).",
    locationMetaSuffix: "не реальное место",
    locationNotSpecified: "точка не указана",
    positionColumn: "Позиция",
    addedToBasket: "Позиция добавлена в корзину.",
    roundedSuffix: " (округлено)",
  },
  catalog: {
    priceOnRequest: "Цена по запросу",
    minStep: "Мин. / шаг",
    snapshotAge: "Возраст снимка:",
    deliveryTerms: "Условия доставки",
    clarifyTerms: "Уточнить условия",
    eyebrow: "Каталог · Алматы",
    lead: "Выберите товары. Условия каждой группы будут видны до отправки.",
    searchLabel: "Поиск по каталогу",
    searchPlaceholder: "Товар, категория или поставщик",
    sortLabel: "Сортировка",
    sortFresh: "Сначала актуальные",
    sortUnitPrice: "Цена за кг/л",
    categoriesLabel: "Категории",
    allProducts: "Все товары",
    hideFilters: "Скрыть фильтры",
    filters: "Фильтры",
    filterSelected: "выбрано",
    filtersLabel: "Фильтры каталога",
    supplierGroup: "Поставщик",
    allSuppliers: "Все поставщики",
    locationGroup: "Точка получения",
    locationNotChosen: "Точка не выбрана",
    coverageNote: "Покрытие и стоимость доставки проверяются в корзине.",
    resultsSuffix: "предложений",
    empty: "Ничего не нашли — попробуйте другое название или сбросьте фильтры.",
    resetFilters: "Сбросить фильтры",
  },
  basket: {
    eyebrow: "Закупка · черновик",
    empty: "Корзина пуста. Добавьте позиции из каталога.",
    locationLabel: "Точка доставки (ваша организация)",
    locationPlaceholder: "— выберите точку —",
    deliveryCheckNote:
      "Доставка проверяется поставщиком по зоне выбранной точки. Пока зона не подтверждена, группа не отправляется.",
    minimumReached: "· достигнут",
    minimumReachedGroup: "Минимум группы набран",
    unknownDeliveryNotice:
      "По одному или нескольким поставщикам стоимость доставки неизвестна. Итог показан без неё и не считается как «бесплатно».",
    requiresClarification: "Требует уточнения",
    notPaymentNote:
      "Это не сумма к оплате. Доставка не включена; подтверждённого заказа ещё нет.",
    chooseLocationFirst: "Сначала выберите точку доставки",
    submitScopeNote:
      "Отправляются только готовые группы поставщиков. Группы, где не достигнут минимум, есть проблема с ценой или не подтверждена зона, остаются в корзине. Реальные заказы не создаются.",
  },
  review: {
    empty: "Здесь начинается следующая закупка",
    eyebrow: "Закупка · проверка",
    fixHeldNote: "Устраните причины в корзине и вернитесь к проверке.",
  },
  offerDetail: {
    observedUnknown: "неизвестно",
    invalidQuantity: "Количество должно быть целым положительным числом.",
    belowMoq: "Минимальный заказ по позиции: {moq}.",
    stepMultiple: "Количество должно быть кратно шагу {step}.",
    eyebrow: "Каталог",
    priceAndTerms: "Цена и условия",
    roleCannotEditBasket: "Ваша роль не может менять корзину (только просмотр/приёмка).",
    deliveryAvailabilityNote:
      "Доставка и доступность для вашей точки проверяются в корзине. Наличие не означает резерв.",
  },
  lists: {
    positionOne: "позиция",
    positionFew: "позиции",
    positionMany: "позиций",
    supplierOne: "поставщик",
    supplierFew: "поставщика",
    supplierMany: "поставщиков",
    unavailablePositionsOne: "позиция недоступна",
    unavailablePositionsFew: "позиции недоступны",
    unavailablePositionsMany: "позиций недоступны",
    positionUnavailableTemplate: "позиция {id} недоступна",
  },
  procurement: {
    eyebrow: "Закупки",
    parentEyebrow: "Закупка",
    empty: "Закупок пока нет. Соберите корзину и отправьте её.",
    dateUnknown: "дата неизвестна",
    readOnlyNotice: "Эта роль в режиме просмотра. Действия по закупке недоступны.",
    statuses: {
      draft: "Черновик",
      awaiting_supplier: "Ожидает ответа поставщика",
      awaiting_buyer_decision: "Ожидает решения покупателя",
      confirmed: "Подтверждено",
      partially_confirmed: "Подтверждено частично",
      rejected: "Отклонено",
      expired: "Истекло",
      cancelled: "Отменено",
    },
  },
  procurementDetail: {
    notFound: "Закупка не найдена или недоступна.",
    timelineSubmitted: "Заявка отправлена",
    localExample: "запрос условий, а не заказ",
    newRevision: "Новая редакция условий",
    originalRequest: "Исходный запрос покупателя",
    revisionWord: "Редакция",
    revisionWordLower: "редакция",
    buyerRole: "покупатель",
    decisionAccepted: "Решение: изменение принято",
    decisionRejected: "Решение: отклонено",
    fulfillmentPrefix: "Исполнение:",
    fulfillmentDetail: "Реальная доставка не выполняется",
    reorderReplayed: "Черновик повтора уже создан. Откройте корзину.",
    reorderFlaggedTemplate:
      "Черновик создан: перенесено {count}. Требуют решения: {flagged}. {reasons}",
    reorderCreatedTemplate:
      "Черновик создан из {count} позиций. Цена и наличие будут перепроверены в корзине. Старые условия не воспроизводятся автоматически.",
    headingPrefix: "Закупка",
    noticeProposal:
      "Поставщик предложил изменение. Оно НЕ применяется автоматически. Примите или отклоните именно эту версию.",
    noticeAccepted:
      "Редакция принята явным решением покупателя. Это не оплата и не подтверждение реальной поставки.",
    noticeConfirmed:
      "Поставщик подтвердил исходный запрос без изменений. Это не оплата и не подтверждение реальной поставки.",
    noticeRejected: "Изменение отклонено. Новые условия не применены.",
    sourcePrefix: "Источник:",
    sourceSuffix: "· условия независимы от соседних подзаказов",
    versionPrefix: "Версия подзаказа:",
    deliveryLocationPrefix: "Точка доставки:",
    notChosenDemo: "не выбрана",
    sellerPrefix: "Продавец:",
    confirmedLinesCaption: "Подтверждённые позиции",
    columnQuantityShort: "Кол-во",
    columnPrice: "Цена",
    columnAmount: "Сумма",
    columnQuantity: "Количество",
    columnPricePerPack: "Цена за упаковку",
    proposalPrefix: "Предложение поставщика №",
    revisionApplyNote:
      "условия применятся только после явного решения. Соседние подзаказы не меняются.",
    outcomeAccepted: "принято",
    outcomeRejected: "отклонено",
    siblingNote: "Изменение одного подзаказа не влияет на остальные.",
    receivingPrefix: "Приёмка ·",
    fulfillmentNote: "Исполнение — отдельное измерение. Оплата не обрабатывается.",
    notPaymentTitle: "Приёмка ≠ оплата",
    notPaymentBody:
      "Наблюдение о количестве не создаёт возврат денег, акт, счёт или автоматическое согласие с заменой.",
    demoNotice: "Не вводите сведения о реальных поставках.",
    goodsOfGroup: "Товары этой группы",
    unknownGoodsNotice:
      "По одной из групп стоимость товаров неизвестна и не показана как ноль.",
    cancelReason: "Отменено покупателем",
    rejectReason: "Отклонено",
  },
  receiving: {
    positionColumn: "Позиция",
    discrepancy: {
      shortage: "Недостача",
      wrong_item: "Неверная позиция",
      unapproved_substitution: "Несогласованная замена",
      damaged: "Повреждение",
      expired: "Просрочка",
      temperature: "Проблема температуры",
      delay: "Задержка",
    },
  },
  team: {
    roles: {
      owner: "Владелец",
      admin: "Администратор",
      buyer: "Закупщик",
      viewer: "Наблюдатель",
      receiver: "Приёмщик",
    },
  },
};

export const buyerKk: BuyerMessages = {
  shared: {
    selected: "Таңдалды",
    suborderAriaLabel: "Қосалқы тапсырыс",
    supplySource: "· жеткізу көзі",
    zoneWord: "аймақ",
    quantityAria: "Саны",
    decreaseAria: "Азайту",
    increaseAria: "Көбейту",
    problemArchived: "Позиция сатылымнан алынды",
    problemPriceStale: "Баға ескірді — растаңыз",
    problemPriceMissing: "Баға көрсетілмеген",
    freeBecauseThreshold: "тегін (шекті мәнге жетті)",
    insufficientRights: "Бұл рөл үшін құқықтар жеткіліксіз",
    roleCannotSubmit:
      "Сіздің рөліңіз сатып алуларды жібере алмайды (тек қарау/қабылдау).",
    locationMetaSuffix: "нақты орын емес",
    locationNotSpecified: "нүкте көрсетілмеген",
    positionColumn: "Позиция",
    addedToBasket: "Позиция себетке қосылды.",
    roundedSuffix: " (дөңгелектелген)",
  },
  catalog: {
    priceOnRequest: "Баға сұраныс бойынша",
    minStep: "Мин. / қадам",
    snapshotAge: "Түсірілім жасы:",
    deliveryTerms: "Жеткізу шарттары",
    clarifyTerms: "Шарттарды нақтылау",
    eyebrow: "Каталог · Алматы",
    lead: "Тауарларды таңдаңыз. Әр топтың шарттары жіберуге дейін көрінеді.",
    searchLabel: "Каталогтан іздеу",
    searchPlaceholder: "Өнім, санат немесе жеткізуші",
    sortLabel: "Сұрыптау",
    sortFresh: "Алдымен өзектілері",
    sortUnitPrice: "Кг/л бағасы",
    categoriesLabel: "Санаттар",
    allProducts: "Барлық өнім",
    hideFilters: "Сүзгілерді жасыру",
    filters: "Сүзгілер",
    filterSelected: "таңдалды",
    filtersLabel: "Каталог сүзгілері",
    supplierGroup: "Жеткізуші",
    allSuppliers: "Барлық жеткізушілер",
    locationGroup: "Алу нүктесі",
    locationNotChosen: "Нүкте таңдалмаған",
    coverageNote: "Қамту мен жеткізу құны себетте тексеріледі.",
    resultsSuffix: "ұсыныс",
    empty: "Ештеңе табылмады — басқа атауды көріңіз немесе сүзгілерді тазалаңыз.",
    resetFilters: "Сүзгілерді тазалау",
  },
  basket: {
    eyebrow: "Сатып алу · жоба",
    empty: "Себет бос. Каталогтан позициялар қосыңыз.",
    locationLabel: "Жеткізу нүктесі (сіздің ұйымыңыз)",
    locationPlaceholder: "— нүктені таңдаңыз —",
    deliveryCheckNote:
      "Жеткізу жеткізуші таңдалған нүктенің аймағы бойынша тексереді. Аймақ расталмайынша, топ жіберілмейді.",
    minimumReached: "· жетті",
    minimumReachedGroup: "Топ минимумы жиналды",
    unknownDeliveryNotice:
      "Бір немесе бірнеше жеткізуші бойынша жеткізу құны белгісіз. Қорытынды онысыз көрсетілген және «тегін» деп есептелмейді.",
    requiresClarification: "Нақтылауды қажет етеді",
    notPaymentNote:
      "Бұл төлеуге арналған сома емес. Жеткізу қосылмаған; расталған тапсырыс әлі жоқ.",
    chooseLocationFirst: "Алдымен жеткізу нүктесін таңдаңыз",
    submitScopeNote:
      "Тек дайын жеткізуші топтары жіберіледі. Минимум жиналмаған, бағасында мәселе бар немесе аймағы расталмаған топтар себетте қалады. Нақты тапсырыстар жасалмайды.",
  },
  review: {
    empty: "Мұнда келесі сатып алу басталады",
    eyebrow: "Сатып алу · тексеру",
    fixHeldNote: "Себеттегі себептерді жойып, тексеруге оралыңыз.",
  },
  offerDetail: {
    observedUnknown: "белгісіз",
    invalidQuantity: "Саны бүтін оң сан болуы керек.",
    belowMoq: "Позиция бойынша ең аз тапсырыс: {moq}.",
    stepMultiple: "Саны {step} қадамына еселі болуы керек.",
    eyebrow: "Каталог",
    priceAndTerms: "Баға және шарттар",
    roleCannotEditBasket: "Сіздің рөліңіз себетті өзгерте алмайды (тек қарау/қабылдау).",
    deliveryAvailabilityNote:
      "Жеткізу мен қолжетімділік сіздің нүктеңіз үшін себетте тексеріледі. Қолжетімділік брондауды білдірмейді.",
  },
  lists: {
    positionOne: "позиция",
    positionFew: "позиция",
    positionMany: "позиция",
    supplierOne: "жеткізуші",
    supplierFew: "жеткізуші",
    supplierMany: "жеткізуші",
    unavailablePositionsOne: "позиция қолжетімсіз",
    unavailablePositionsFew: "позиция қолжетімсіз",
    unavailablePositionsMany: "позиция қолжетімсіз",
    positionUnavailableTemplate: "{id} позициясы қолжетімсіз",
  },
  procurement: {
    eyebrow: "Сатып алулар",
    parentEyebrow: "Сатып алу",
    empty: "Әзірге сатып алулар жоқ. Себетті жинап, оны жіберіңіз.",
    dateUnknown: "күні белгісіз",
    readOnlyNotice: "Бұл рөл қарау режимінде. Сатып алу бойынша әрекеттер қолжетімсіз.",
    statuses: {
      draft: "Жоба",
      awaiting_supplier: "Жеткізушінің жауабын күтеді",
      awaiting_buyer_decision: "Сатып алушының шешімін күтеді",
      confirmed: "Расталды",
      partially_confirmed: "Ішінара расталды",
      rejected: "Қабылданбады",
      expired: "Мерзімі өтті",
      cancelled: "Бас тартылды",
    },
  },
  procurementDetail: {
    notFound: "Сатып алу табылмады немесе қолжетімсіз.",
    timelineSubmitted: "Өтінім жіберілді",
    localExample: "шарттарға сұрау, тапсырыс емес",
    newRevision: "Шарттардың жаңа нұсқасы",
    originalRequest: "Сатып алушының бастапқы сұранысы",
    revisionWord: "Нұсқа",
    revisionWordLower: "нұсқа",
    buyerRole: "сатып алушы",
    decisionAccepted: "Шешім: өзгеріс қабылданды",
    decisionRejected: "Шешім: қабылданбады",
    fulfillmentPrefix: "Орындалу:",
    fulfillmentDetail: "Нақты жеткізу орындалмайды",
    reorderReplayed: "Қайталау жобасы әлдеқашан жасалған. Себетті ашыңыз.",
    reorderFlaggedTemplate:
      "Жоба жасалды: {count} көшірілді. Шешімді қажет етеді: {flagged}. {reasons}",
    reorderCreatedTemplate:
      "Жоба {count} позициядан жасалды. Баға мен қолжетімділік себетте қайта тексеріледі. Ескі шарттар автоматты түрде қайталанбайды.",
    headingPrefix: "Сатып алу",
    noticeProposal:
      "Жеткізуші өзгеріс ұсынды. Ол автоматты түрде ҚОЛДАНЫЛМАЙДЫ. Дәл осы нұсқаны қабылдаңыз немесе қабылдамаңыз.",
    noticeAccepted:
      "Нұсқа сатып алушының нақты шешімімен қабылданды. Бұл төлем немесе нақты жеткізуді растау емес.",
    noticeConfirmed:
      "Жеткізуші бастапқы сұранысты өзгеріссіз растады. Бұл төлем немесе нақты жеткізуді растау емес.",
    noticeRejected: "Өзгеріс қабылданбады. Жаңа шарттар қолданылмады.",
    sourcePrefix: "Дереккөз:",
    sourceSuffix: "· шарттар көршілес қосалқы тапсырыстардан тәуелсіз",
    versionPrefix: "Қосалқы тапсырыс нұсқасы:",
    deliveryLocationPrefix: "Жеткізу нүктесі:",
    notChosenDemo: "таңдалмаған",
    sellerPrefix: "Сатушы:",
    confirmedLinesCaption: "Расталған позициялар",
    columnQuantityShort: "Саны",
    columnPrice: "Баға",
    columnAmount: "Сома",
    columnQuantity: "Саны",
    columnPricePerPack: "Қаптама бағасы",
    proposalPrefix: "Жеткізуші ұсынысы №",
    revisionApplyNote:
      "шарттар нақты шешімнен кейін ғана қолданылады. Көршілес қосалқы тапсырыстар өзгермейді.",
    outcomeAccepted: "қабылданды",
    outcomeRejected: "қабылданбады",
    siblingNote: "Бір қосалқы тапсырысты өзгерту қалғандарына әсер етпейді.",
    receivingPrefix: "Қабылдау ·",
    fulfillmentNote: "Орындалу — жеке өлшем. Төлем өңделмейді.",
    notPaymentTitle: "Қабылдау ≠ төлем",
    notPaymentBody:
      "Сан туралы байқау ақшаны қайтару, акт, шот немесе ауыстыруға автоматты келісім жасамайды.",
    demoNotice: "Нақты жеткізулер туралы мәліметтерді енгізбеңіз.",
    goodsOfGroup: "Осы топтың тауарлары",
    unknownGoodsNotice:
      "Топтардың бірі бойынша тауар құны белгісіз және нөл ретінде көрсетілмеген.",
    cancelReason: "Сатып алушы бас тартты",
    rejectReason: "Қабылданбады",
  },
  receiving: {
    positionColumn: "Позиция",
    discrepancy: {
      shortage: "Жетіспеушілік",
      wrong_item: "Қате позиция",
      unapproved_substitution: "Келісілмеген ауыстыру",
      damaged: "Зақымдалу",
      expired: "Мерзімі өткен",
      temperature: "Температура мәселесі",
      delay: "Кешігу",
    },
  },
  team: {
    roles: {
      owner: "Иесі",
      admin: "Әкімші",
      buyer: "Сатып алушы",
      viewer: "Бақылаушы",
      receiver: "Қабылдаушы",
    },
  },
};

export const buyerEn: BuyerMessages = {
  shared: {
    selected: "Selected",
    suborderAriaLabel: "Suborder",
    supplySource: "· supply source",
    zoneWord: "zone",
    quantityAria: "Quantity",
    decreaseAria: "Decrease",
    increaseAria: "Increase",
    problemArchived: "Item is no longer for sale",
    problemPriceStale: "Price is out of date — confirm it",
    problemPriceMissing: "Price not specified",
    freeBecauseThreshold: "free (threshold reached)",
    insufficientRights: "Insufficient rights for this role",
    roleCannotSubmit: "Your role cannot submit procurements (view/receiving only).",
    locationMetaSuffix: "not an actual location",
    locationNotSpecified: "location not specified",
    positionColumn: "Item",
    addedToBasket: "Item added to the basket.",
    roundedSuffix: " (rounded)",
  },
  catalog: {
    priceOnRequest: "Price on request",
    minStep: "Min / step",
    snapshotAge: "Snapshot age:",
    deliveryTerms: "Delivery terms",
    clarifyTerms: "Clarify terms",
    eyebrow: "Catalog · Almaty",
    lead: "Choose products. Each group's terms are visible before submission.",
    searchLabel: "Search the catalog",
    searchPlaceholder: "Product, category or supplier",
    sortLabel: "Sort by",
    sortFresh: "Freshest first",
    sortUnitPrice: "Price per kg/l",
    categoriesLabel: "Categories",
    allProducts: "All products",
    hideFilters: "Hide filters",
    filters: "Filters",
    filterSelected: "selected",
    filtersLabel: "Catalog filters",
    supplierGroup: "Supplier",
    allSuppliers: "All suppliers",
    locationGroup: "Delivery location",
    locationNotChosen: "No location chosen",
    coverageNote: "Delivery coverage and cost are checked in the basket.",
    resultsSuffix: "offers",
    empty: "Nothing found — try another name or reset the filters.",
    resetFilters: "Reset filters",
  },
  basket: {
    eyebrow: "Procurement · draft",
    empty: "The basket is empty. Add items from the catalog.",
    locationLabel: "Delivery location (your organisation)",
    locationPlaceholder: "— choose a location —",
    deliveryCheckNote:
      "Delivery is checked by the supplier against the zone of the chosen location. Until the zone is confirmed, the group is not submitted.",
    minimumReached: "· reached",
    minimumReachedGroup: "Group minimum reached",
    unknownDeliveryNotice:
      "Delivery cost is unknown for one or more suppliers. The total is shown without it and is not counted as “free”.",
    requiresClarification: "Requires clarification",
    notPaymentNote:
      "This is not an amount payable. Delivery is not included; there is no confirmed order yet.",
    chooseLocationFirst: "Choose a delivery location first",
    submitScopeNote:
      "Only ready supplier groups are submitted. Groups whose minimum is not reached, that have a price problem, or whose zone is not confirmed stay in the basket. No real orders are created.",
  },
  review: {
    empty: "Your next procurement starts here",
    eyebrow: "Procurement · review",
    fixHeldNote: "Resolve the reasons in the basket and come back to review.",
  },
  offerDetail: {
    observedUnknown: "unknown",
    invalidQuantity: "Quantity must be a positive whole number.",
    belowMoq: "Minimum order for this item: {moq}.",
    stepMultiple: "Quantity must be a multiple of the step {step}.",
    eyebrow: "Catalog",
    priceAndTerms: "Price and terms",
    roleCannotEditBasket: "Your role cannot change the basket (view/receiving only).",
    deliveryAvailabilityNote:
      "Delivery and availability for your location are checked in the basket. Availability does not mean a reservation.",
  },
  lists: {
    positionOne: "item",
    positionFew: "items",
    positionMany: "items",
    supplierOne: "supplier",
    supplierFew: "suppliers",
    supplierMany: "suppliers",
    unavailablePositionsOne: "item unavailable",
    unavailablePositionsFew: "items unavailable",
    unavailablePositionsMany: "items unavailable",
    positionUnavailableTemplate: "item {id} is unavailable",
  },
  procurement: {
    eyebrow: "Procurements",
    parentEyebrow: "Procurement",
    empty: "No procurements yet. Build a basket and submit it.",
    dateUnknown: "date unknown",
    readOnlyNotice:
      "This role is in view-only mode. Procurement actions are unavailable.",
    statuses: {
      draft: "Draft",
      awaiting_supplier: "Awaiting supplier response",
      awaiting_buyer_decision: "Awaiting buyer decision",
      confirmed: "Confirmed",
      partially_confirmed: "Partially confirmed",
      rejected: "Rejected",
      expired: "Expired",
      cancelled: "Cancelled",
    },
  },
  procurementDetail: {
    notFound: "Procurement not found or unavailable.",
    timelineSubmitted: "Request submitted",
    localExample: "a request for terms, not an order",
    newRevision: "New revision of terms",
    originalRequest: "Buyer's original request",
    revisionWord: "Revision",
    revisionWordLower: "revision",
    buyerRole: "buyer",
    decisionAccepted: "Decision: change accepted",
    decisionRejected: "Decision: rejected",
    fulfillmentPrefix: "Fulfillment:",
    fulfillmentDetail: "No real delivery takes place",
    reorderReplayed: "A repeat draft has already been created. Open the basket.",
    reorderFlaggedTemplate:
      "Draft created: {count} carried over. Needing a decision: {flagged}. {reasons}",
    reorderCreatedTemplate:
      "Draft created from {count} items. Price and availability will be re-checked in the basket. Previous terms are not reproduced automatically.",
    headingPrefix: "Procurement",
    noticeProposal:
      "The supplier proposed a change. It is NOT applied automatically. Accept or reject this exact version.",
    noticeAccepted:
      "The revision was accepted by an explicit buyer decision. This is not a payment and not a confirmation of real delivery.",
    noticeConfirmed:
      "The supplier confirmed the original request without changes. This is not a payment and not a confirmation of real delivery.",
    noticeRejected: "The change was rejected. The new terms were not applied.",
    sourcePrefix: "Source:",
    sourceSuffix: "· terms are independent of sibling suborders",
    versionPrefix: "Suborder version:",
    deliveryLocationPrefix: "Delivery location:",
    notChosenDemo: "not chosen",
    sellerPrefix: "Seller:",
    confirmedLinesCaption: "Confirmed items",
    columnQuantityShort: "Qty",
    columnPrice: "Price",
    columnAmount: "Amount",
    columnQuantity: "Quantity",
    columnPricePerPack: "Price per pack",
    proposalPrefix: "Supplier proposal No.",
    revisionApplyNote:
      "terms apply only after an explicit decision. Sibling suborders are not changed.",
    outcomeAccepted: "accepted",
    outcomeRejected: "rejected",
    siblingNote: "Changing one suborder does not affect the others.",
    receivingPrefix: "Receiving ·",
    fulfillmentNote: "Fulfillment is a separate dimension. Payment is not processed.",
    notPaymentTitle: "Receiving ≠ payment",
    notPaymentBody:
      "A quantity observation does not create a refund, an act, an invoice, or automatic consent to a substitution.",
    demoNotice: "Do not enter real delivery details.",
    goodsOfGroup: "Items in this group",
    unknownGoodsNotice:
      "For one of the groups the cost of goods is unknown and is not shown as zero.",
    cancelReason: "Cancelled by the buyer",
    rejectReason: "Rejected",
  },
  receiving: {
    positionColumn: "Item",
    discrepancy: {
      shortage: "Shortage",
      wrong_item: "Wrong item",
      unapproved_substitution: "Unapproved substitution",
      damaged: "Damaged",
      expired: "Expired",
      temperature: "Temperature problem",
      delay: "Delay",
    },
  },
  team: {
    roles: {
      owner: "Owner",
      admin: "Administrator",
      buyer: "Buyer",
      viewer: "Viewer",
      receiver: "Receiver",
    },
  },
};
