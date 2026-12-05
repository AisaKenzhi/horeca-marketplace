/**
 * Platform (admin/operator) UI copy added by LOC-01.
 *
 * `adminKk` is a real Kazakh translation of the platform critical path, still
 * pending a native-speaker review before a live pilot. Keep keys added here
 * mirrored in both locales; missing keys fail the type check by design.
 *
 * Admin and operator are read-only demo roles: every disclaimer about the local
 * contour, the absence of real moderation/verification and the missing external
 * providers is preserved verbatim in both locales.
 */

export type AdminGateId =
  "catalog" | "payments" | "delivery" | "messages" | "verification";

export interface AdminGateCopy {
  readonly area: string;
  readonly stateLabel: string;
  readonly available: string;
  readonly nextStep: string;
}

export interface AdminMessages {
  /** Labels repeated across several read-only platform screens. */
  readonly shared: {
    readonly eyebrow: string;
    readonly panelTitle: string;
    readonly panelDescription: string;
    readonly retryAccess: string;
    readonly toHome: string;
    readonly accessRestricted: string;
    readonly backHome: string;
    readonly checkingAccess: string;
    readonly notFoundTitle: string;
    readonly notFoundDescription: string;
    readonly notFoundMessage: string;
    readonly toOverview: string;
    readonly dataUnavailable: string;
    readonly retryLoad: string;
    readonly notLoaded: string;
    readonly allOrganizations: string;
    readonly allCases: string;
    readonly typeBuyer: string;
    readonly typeSupplier: string;
    readonly verify: string;
    readonly action: string;
    readonly category: string;
    readonly type: string;
    readonly organization: string;
    readonly state: string;
    readonly verificationHeader: string;
    readonly verification: {
      readonly draft: string;
      readonly pending: string;
      readonly approved: string;
      readonly rejected: string;
      readonly notDeclared: string;
    };
  };
  readonly overview: {
    readonly title: string;
    readonly description: string;
    readonly auditAction: string;
    readonly summaryAria: string;
    readonly statVendorEyebrow: string;
    readonly statPendingLabel: string;
    readonly statCatalogEyebrow: string;
    readonly statOffersLabel: string;
    readonly statRequestsEyebrow: string;
    readonly statRequestsLabel: string;
    readonly statExternalEyebrow: string;
    readonly statExternalLabel: string;
    readonly recentTitle: string;
    readonly allRequests: string;
    readonly noVisibleRequests: string;
    readonly linesPrefix: string;
    readonly gatesMiniTitle: string;
    readonly allGates: string;
    readonly demoToolsTitle: string;
    readonly demoToolsBody: string;
    readonly demoQueueLink: string;
    readonly accessNotice: string;
    readonly loading: string;
  };
  readonly gates: {
    readonly title: string;
    readonly description: string;
    readonly notice: string;
    readonly tableLabel: string;
    readonly caption: string;
    readonly contour: string;
    readonly state: string;
    readonly available: string;
    readonly nextStep: string;
    readonly footer: string;
    readonly rows: Readonly<Record<AdminGateId, AdminGateCopy>>;
  };
  readonly organizations: {
    readonly title: string;
    readonly description: string;
    readonly searchAria: string;
    readonly searchPlaceholder: string;
    readonly typeAria: string;
    readonly allTypes: string;
    readonly empty: string;
    readonly tableLabel: string;
    readonly caption: string;
    readonly myRole: string;
    readonly access: string;
    readonly noScreen: string;
    readonly noScreenReason: string;
    readonly notice: string;
    readonly accessLocalExample: string;
    readonly accessNoPublicPublication: string;
    readonly loading: string;
  };
  readonly catalog: {
    readonly title: string;
    readonly description: string;
    readonly noticeInfo: string;
    readonly noticeWarn: string;
    readonly priceFresh: string;
    readonly priceStale: string;
    readonly priceUnknown: string;
    readonly availabilityUnknown: string;
    readonly availInStock: string;
    readonly availLowStock: string;
    readonly availOutOfStock: string;
    readonly availOnRequest: string;
    readonly availabilityStalePrefix: string;
    readonly availabilityStaleSuffix: string;
    readonly availabilityUnconfirmed: string;
    readonly empty: string;
    readonly tableLabel: string;
    readonly caption: string;
    readonly offer: string;
    readonly source: string;
    readonly revision: string;
    readonly publication: string;
    readonly price: string;
    readonly availability: string;
    readonly published: string;
    readonly draft: string;
    readonly requestFix: string;
    readonly requestFixReason: string;
    readonly priceUnspecified: string;
    readonly freshnessFresh: string;
    readonly freshnessStale: string;
    readonly freshnessUnknown: string;
    readonly loading: string;
  };
  readonly requests: {
    readonly title: string;
    readonly description: string;
    readonly summaryAria: string;
    readonly statRequestsEyebrow: string;
    readonly statRequestsLabel: string;
    readonly statPendingEyebrow: string;
    readonly statPendingLabel: string;
    readonly statConflictsEyebrow: string;
    readonly statConflictsLabel: string;
    readonly empty: string;
    readonly tableLabel: string;
    readonly caption: string;
    readonly request: string;
    readonly buyer: string;
    readonly date: string;
    readonly status: string;
    readonly lines: string;
    readonly summaryMissing: string;
    readonly summaryMissingReason: string;
    readonly notice: string;
    readonly statusSubmitted: string;
    readonly loading: string;
  };
  readonly cases: {
    readonly title: string;
    readonly description: string;
    readonly notice: string;
    readonly empty: string;
    readonly tableLabel: string;
    readonly caption: string;
    readonly reference: string;
    readonly summary: string;
    readonly updated: string;
    readonly review: string;
    readonly openTitle: string;
    readonly openBody: string;
    readonly openSuccess: string;
    readonly referenceLabel: string;
    readonly referencePlaceholder: string;
    readonly summaryLabel: string;
    readonly summaryPlaceholder: string;
    readonly reasonLabel: string;
    readonly reasonPlaceholder: string;
    readonly openAction: string;
    readonly footer: string;
    readonly loading: string;
  };
  readonly caseDetail: {
    readonly eyebrow: string;
    readonly title: string;
    readonly loading: string;
    readonly notFoundTitle: string;
    readonly notFoundDescription: string;
    readonly notFoundMessage: string;
    readonly loadError: string;
    readonly headingPrefix: string;
    readonly descriptionSuffix: string;
    readonly notice: string;
    readonly contextTitle: string;
    readonly reference: string;
    readonly category: string;
    readonly summary: string;
    readonly opened: string;
    readonly updated: string;
    readonly versionPrefix: string;
    readonly versionSuffix: string;
    readonly timelineTitle: string;
    readonly actorModerator: string;
    readonly actorServerRole: string;
    readonly correctionPrefix: string;
    readonly timelineFooter: string;
    readonly noteTitle: string;
    readonly noteLabel: string;
    readonly notePlaceholder: string;
    readonly noteAction: string;
    readonly noteSuccess: string;
    readonly statusTitle: string;
    readonly statusBody: string;
    readonly statusLabel: string;
    readonly statusReasonLabel: string;
    readonly statusReasonPlaceholder: string;
    readonly statusAction: string;
    readonly statusSuccess: string;
    readonly compensationTitle: string;
    readonly compensationBody: string;
    readonly compensationTargetLabel: string;
    readonly compensationTargetPlaceholder: string;
    readonly compensationReasonLabel: string;
    readonly compensationReasonPlaceholder: string;
    readonly compensationAction: string;
    readonly compensationSuccess: string;
    readonly allCompensated: string;
    readonly eventOptionPrefix: string;
  };
  readonly moderation: {
    readonly queueTitle: string;
    readonly queueBody: string;
    readonly serverRolePill: string;
    readonly checkingAccess: string;
    readonly queueEmpty: string;
    readonly queueTable: string;
    readonly submitted: string;
    readonly queueFooter: string;
    readonly eyebrow: string;
    readonly receiptTitle: string;
    readonly receiptDescription: string;
    readonly receiptApproved: string;
    readonly receiptRejected: string;
    readonly receiptSuffixPrefix: string;
    readonly receiptSuffixEnd: string;
    readonly detailTitle: string;
    readonly detailLoading: string;
    readonly accessRestricted: string;
    readonly notFoundTitle: string;
    readonly notFoundDescription: string;
    readonly notFoundMessage: string;
    readonly headingPrefix: string;
    readonly descriptionPrefix: string;
    readonly descriptionSuffix: string;
    readonly orgNotice: string;
    readonly dataTitle: string;
    readonly cityLabel: string;
    readonly cityUnknown: string;
    readonly categoriesLabel: string;
    readonly categoriesUnknown: string;
    readonly documentsLabel: string;
    readonly documentsUnknown: string;
    readonly reasonLabel: string;
    readonly reasonPlaceholder: string;
    readonly approve: string;
    readonly reject: string;
    readonly requestInfo: string;
    readonly requestInfoReason: string;
    readonly reasonNote: string;
    readonly historyTitle: string;
    readonly historyCreated: string;
    readonly historyCreatedSuffix: string;
    readonly historyWaiting: string;
    readonly historyWaitingSuffix: string;
    readonly historyFooter: string;
  };
  readonly health: {
    readonly title: string;
    readonly description: string;
    readonly recheck: string;
    readonly notice: string;
    readonly error: string;
    readonly loading: string;
    readonly overallTitle: string;
    readonly snapshotPrefix: string;
    readonly snapshotFreshnessPrefix: string;
    readonly snapshotFreshnessNote: string;
    readonly dependenciesTable: string;
    readonly caption: string;
    readonly contour: string;
    readonly state: string;
    readonly latency: string;
    readonly observed: string;
    readonly reason: string;
    readonly optionalSuffix: string;
    readonly latencySuffix: string;
    readonly staleSuffix: string;
    readonly alertsTitle: string;
    readonly alertsBody: string;
    readonly noAlerts: string;
    readonly alertsAria: string;
    readonly critical: string;
    readonly attention: string;
    readonly logTitle: string;
    readonly logBody: string;
    readonly logAria: string;
    readonly footer: string;
  };
  readonly notifications: {
    readonly title: string;
    readonly description: string;
    readonly notice: string;
    readonly activeOnly: string;
    readonly deliverSuccess: string;
    readonly deadLetter: string;
    readonly failureRecordedPrefix: string;
    readonly failureRecordedEnd: string;
    readonly empty: string;
    readonly tableLabel: string;
    readonly caption: string;
    readonly event: string;
    readonly object: string;
    readonly recipient: string;
    readonly state: string;
    readonly attempts: string;
    readonly error: string;
    readonly created: string;
    readonly objectVersionPrefix: string;
    readonly deliver: string;
    readonly recordFailure: string;
    readonly noMoreAttempts: string;
    readonly loadMoreLoading: string;
    readonly loadMore: string;
    readonly failureTitle: string;
    readonly failureBody: string;
    readonly failureReasonLabel: string;
    readonly failureReasonPlaceholder: string;
    readonly failureAction: string;
    readonly cancel: string;
    readonly footer: string;
    readonly loading: string;
  };
  readonly audit: {
    readonly eyebrow: string;
    readonly accessRestricted: string;
    readonly title: string;
    readonly description: string;
    readonly notice: string;
    readonly searchAria: string;
    readonly searchPlaceholder: string;
    readonly periodAria: string;
    readonly allDates: string;
    readonly emptyNoEvents: string;
    readonly emptyFiltered: string;
    readonly tableLabel: string;
    readonly caption: string;
    readonly timeHeader: string;
    readonly event: string;
    readonly actor: string;
    readonly entity: string;
    readonly result: string;
    readonly dataTime: string;
    readonly recorded: string;
    readonly footer: string;
  };
  readonly operator: {
    readonly accessDenied: string;
    readonly caption: string;
    readonly supplier: string;
    readonly zones: string;
    readonly storefront: string;
    readonly minimumOrder: string;
    readonly draftDemo: string;
    readonly footerPrefix: string;
    readonly footerEnd: string;
  };
}

export const adminRu: AdminMessages = {
  shared: {
    eyebrow: "Администратор · локальный контур",
    panelTitle: "Панель платформы",
    panelDescription: "Доступ выдаётся только доверенной серверной ролью модератора.",
    retryAccess: "Повторить проверку полномочий",
    toHome: "На главную",
    accessRestricted:
      "Доступ к панели платформы ограничен: у этой учётной записи нет доверенной роли модератора. Клиентские флаги, metadata и демо-персоны полномочий не выдают.",
    backHome: "Вернуться на главную →",
    checkingAccess: "Проверяем полномочия администратора…",
    notFoundTitle: "Раздел не найден",
    notFoundDescription: "Такого раздела админ-панели нет в локальном демо.",
    notFoundMessage: "Раздел не найден.",
    toOverview: "К обзору платформы",
    dataUnavailable: "Данные недоступны",
    retryLoad: "Повторить загрузку",
    notLoaded: "Данные ещё не загружены.",
    allOrganizations: "Все организации",
    allCases: "Все обращения",
    typeBuyer: "Покупатель",
    typeSupplier: "Поставщик",
    verify: "Проверить",
    action: "Действие",
    category: "Категория",
    type: "Тип",
    organization: "Организация",
    state: "Состояние",
    verificationHeader: "Проверка",
    verification: {
      draft: "Черновик",
      pending: "На рассмотрении",
      approved: "Одобрен",
      rejected: "Отклонён",
      notDeclared: "Не заявлена",
    },
  },
  overview: {
    title: "Платформа под контролем",
    description: "Очереди решений, а не декоративные показатели выручки.",
    auditAction: "Журнал действий",
    summaryAria: "Сводка платформы",
    statVendorEyebrow: "Проверка поставщиков",
    statPendingLabel: "Ожидают решения",
    statCatalogEyebrow: "Каталог",
    statOffersLabel: "Видимые предложения",
    statRequestsEyebrow: "Видимые заявки",
    statRequestsLabel: "Не реальные сделки",
    statExternalEyebrow: "Внешние операции",
    statExternalLabel: "Не подключены",
    recentTitle: "Последние видимые заявки",
    allRequests: "Все заявки →",
    noVisibleRequests: "Видимых заявок нет.",
    linesPrefix: " · строк: ",
    gatesMiniTitle: "Операционные допуски",
    allGates: "Все допуски →",
    demoToolsTitle: "Демо-инструменты",
    demoToolsBody:
      "Синтетическая очередь оператора не использует серверный контур и не показывает чужие организации.",
    demoQueueLink: "Демо-очередь оператора →",
    accessNotice:
      "Доступ выдаётся доверенной серверной ролью. Выбор «Администратор» в панели демо-ролей не является авторизацией.",
    loading: "Загружаем доступные данные…",
  },
  gates: {
    title: "Операционные допуски",
    description: "Информационная страница. Переключателя «включить production» нет.",
    notice:
      "Этот дизайн не разрешает публичный запуск, реальные сделки, внешние сообщения или работу с реальными данными.",
    tableLabel: "Операционные допуски платформы",
    caption: "Готовность внешних контуров",
    contour: "Контур",
    state: "Состояние",
    available: "Что доступно",
    nextStep: "Следующий шаг",
    footer:
      "Состояния описывают только локальный прототип на синтетических данных. Staging, pilot и production отдельно не подключены и не проверены этим экраном.",
    rows: {
      catalog: {
        area: "Каталог и закупки",
        stateLabel: "Локальный пример",
        available: "Синтетические сценарии",
        nextStep: "Локальные проверки",
      },
      payments: {
        area: "Платежи",
        stateLabel: "Не подключены",
        available: "Никаких списаний и возвратов",
        nextStep: "Юридическая и провайдерская готовность",
      },
      delivery: {
        area: "Доставка",
        stateLabel: "Не подключена",
        available: "Условия как данные, не обещание",
        nextStep: "Подтверждённый процесс и допуск",
      },
      messages: {
        area: "Сообщения",
        stateLabel: "Только локально",
        available: "Никаких внешних отправок",
        nextStep: "Провайдер и согласие получателя",
      },
      verification: {
        area: "Проверка поставщиков",
        stateLabel: "Локальный статус",
        available: "Синтетические профили",
        nextStep: "Реальная бизнес-проверка и документы",
      },
    },
  },
  organizations: {
    title: "Организации",
    description:
      "Профиль организации, участники и решение о доступе — отдельные сущности. Здесь только сводка, доступная через RLS.",
    searchAria: "Поиск организаций",
    searchPlaceholder: "Название организации",
    typeAria: "Тип организации",
    allTypes: "Все типы",
    empty: "По этому фильтру организаций нет.",
    tableLabel: "Организации и доступ",
    caption: "Организации, видимые текущей учётной записи",
    myRole: "Моя роль",
    access: "Доступ",
    noScreen: "Нет экрана этой записи",
    noScreenReason: "Детальный экран организации не подключён в локальном демо.",
    notice:
      "Тип организации и роль назначены базой. Администратор не становится покупателем или поставщиком для просмотра деталей и не меняет роли из клиентских metadata.",
    accessLocalExample: "Локальный пример",
    accessNoPublicPublication: "Без публичной публикации",
    loading: "Загружаем организации…",
  },
  catalog: {
    title: "Каталог на проверке",
    description:
      "Публикация и актуальность наблюдений — разные оси. Решение по товару не заменяет проверку поставщика.",
    noticeInfo:
      "Показывать основание публикации и актуальность наблюдений. Не маркировать товар как безопасный, сертифицированный или зарезервированный.",
    noticeWarn:
      "Одобрение профиля поставщика не публикует товар автоматически. В локальном контуре нет действия публикации, исправления или снятия с публикации.",
    priceFresh: "Цена актуальна",
    priceStale: "Цена устарела — нужно подтвердить",
    priceUnknown: "Время обновления неизвестно",
    availabilityUnknown: "Наличие не указано",
    availInStock: "В наличии",
    availLowStock: "Мало",
    availOutOfStock: "Нет в наличии",
    availOnRequest: "Под заказ",
    availabilityStalePrefix: "Требует проверки: было «",
    availabilityStaleSuffix: "»",
    availabilityUnconfirmed: "Наличие не подтверждено",
    empty: "Видимых предложений каталога нет.",
    tableLabel: "Предложения на проверке",
    caption: "Предложения, видимые текущей учётной записи",
    offer: "Предложение",
    source: "Источник",
    revision: "Редакция",
    publication: "Публикация",
    price: "Цена",
    availability: "Наличие",
    published: "Опубликовано",
    draft: "Черновик",
    requestFix: "Запросить исправление",
    requestFixReason:
      "Решение по каталогу не подключено в локальном демо: доступен только просмотр.",
    priceUnspecified: "Не указана",
    freshnessFresh: "наблюдение актуально",
    freshnessStale: "устарело — нужно подтвердить",
    freshnessUnknown: "время обновления неизвестно",
    loading: "Загружаем предложения…",
  },
  requests: {
    title: "Контроль заявок",
    description: "Обзор независимых групп и проблем без изменения решений покупателя.",
    summaryAria: "Сводка заявок",
    statRequestsEyebrow: "Заявки в примере",
    statRequestsLabel: "Не реальные сделки",
    statPendingEyebrow: "Ожидают решения",
    statPendingLabel: "Статус submitted в демо",
    statConflictsEyebrow: "Конфликты версии",
    statConflictsLabel: "Не перезаписываем молча",
    empty: "Видимых запросов нет.",
    tableLabel: "Видимые заявки",
    caption: "Заявки, видимые текущей учётной записи",
    request: "Заявка",
    buyer: "Покупатель",
    date: "Дата",
    status: "Статус",
    lines: "Строк",
    summaryMissing: "Сводка не подключена",
    summaryMissingReason:
      "Отдельная серверная сводка для администратора не подключена в локальном демо.",
    notice:
      "Статус submitted означает запрос, а не заказ, оплату, резерв или доставку. Администратор не перехватывает решение покупателя и не меняет строки молча.",
    statusSubmitted: "Отправлена (демо)",
    loading: "Загружаем видимые заявки…",
  },
  cases: {
    title: "Обращения",
    description:
      "Ручной разбор исключений. Нет автоматических возвратов, выплат и внешних отправок.",
    notice:
      "Локальный контур: обращения открывает доверенный модератор вручную. Заметки, статусы и компенсации добавляются только новыми записями с причиной — история не редактируется.",
    empty:
      "Обращений нет. Откройте локальное обращение ниже, чтобы разобрать исключение.",
    tableLabel: "Обращения поддержки",
    caption: "Обращения поддержки",
    reference: "Ссылка",
    summary: "Описание",
    updated: "Обновлено",
    review: "Разобрать",
    openTitle: "Открыть локальное обращение",
    openBody:
      "Ссылка связывает обращение с синтетической закупкой или приёмкой. Внешние уведомления, возвраты и выплаты не отправляются.",
    openSuccess: "Обращение открыто: запись добавлена в append-only журнал.",
    referenceLabel: "Ссылка на закупку или приёмку",
    referencePlaceholder: "Например, DEMO-CASE-01",
    summaryLabel: "Короткое описание",
    summaryPlaceholder: "Что наблюдалось: например, получено 2 из 3 бутылок",
    reasonLabel: "Причина открытия",
    reasonPlaceholder: "Почему исключение требует ручного разбора",
    openAction: "Открыть обращение",
    footer:
      "Возвраты, выплаты, списания и сообщения вовне не выполняются. Финансовые и юридические последствия требуют отдельного допуска.",
    loading: "Загружаем обращения…",
  },
  caseDetail: {
    eyebrow: "Обращения / разбор",
    title: "Разбор обращения",
    loading: "Загружаем обращение…",
    notFoundTitle: "Обращение недоступно",
    notFoundDescription: "Запись не найдена или находится вне вашего доступа.",
    notFoundMessage: "Обращение недоступно.",
    loadError: "Не удалось загрузить обращение.",
    headingPrefix: "Обращение · ",
    descriptionSuffix: " · локальная запись без финансовых последствий",
    notice:
      "Локальный разбор не выполняет возвраты, выплаты, списания и сообщения вовне. Исправление ошибки — только новое компенсирующее событие с причиной.",
    contextTitle: "Контекст",
    reference: "Ссылка",
    category: "Категория",
    summary: "Описание",
    opened: "Открыто",
    updated: "Обновлено",
    versionPrefix: "Версия записи ",
    versionSuffix:
      ". Каждое действие требует актуальной версии, иначе сервер отклоняет запись как устаревшую.",
    timelineTitle: "История обращения",
    actorModerator: "модератор платформы",
    actorServerRole: "серверная роль",
    correctionPrefix: "Исправление к событию №",
    timelineFooter:
      "Журнал append-only: записи не редактируются и не удаляются. Время показано в локальной демо-зоне.",
    noteTitle: "Внутренняя заметка",
    noteLabel: "Заметка",
    notePlaceholder: "Что проверили и что известно. Не содержит платёжных данных.",
    noteAction: "Добавить заметку",
    noteSuccess: "Заметка добавлена в append-only журнал.",
    statusTitle: "Изменить статус",
    statusBody:
      "Допустимые переходы: вперёд по разбору или возврат в работу с причиной. Закрытое обращение нельзя перепрыгнуть в другой статус.",
    statusLabel: "Новый статус",
    statusReasonLabel: "Причина изменения",
    statusReasonPlaceholder: "Почему статус меняется",
    statusAction: "Изменить статус",
    statusSuccess: "Статус изменён новой записью с причиной.",
    compensationTitle: "Компенсирующая запись",
    compensationBody:
      "Исправляет конкретную запись журнала, не меняя её. Одно событие можно компенсировать один раз; ошибочную компенсацию исправляют новой записью.",
    compensationTargetLabel: "Какое событие исправляем",
    compensationTargetPlaceholder: "Выберите событие",
    compensationReasonLabel: "Причина исправления",
    compensationReasonPlaceholder: "Что было неверно и что подтверждает исправление",
    compensationAction: "Записать компенсацию",
    compensationSuccess: "Компенсирующая запись добавлена. История не изменялась.",
    allCompensated:
      "Все записи уже компенсированы. Новую запись можно исправить после её добавления.",
    eventOptionPrefix: "№",
  },
  moderation: {
    queueTitle: "Очередь модерации",
    queueBody:
      "Профили, ожидающие решения. Доступ подтверждает доверенная серверная роль, а не клиентский флаг.",
    serverRolePill: "Доступ по серверной роли",
    checkingAccess: "Проверяем полномочия…",
    queueEmpty: "Ожидающих проверки профилей нет.",
    queueTable: "Очередь проверки поставщиков",
    submitted: "Подана",
    queueFooter:
      "Решение — внутренний статус локального прототипа. Оно не является юридической верификацией, сертификацией качества или разрешением на реальные закупки.",
    eyebrow: "Модерация / профиль",
    receiptTitle: "Профиль рассмотрен",
    receiptDescription: "Решение записано в append-only журнал локального контура.",
    receiptApproved: "Профиль одобрен",
    receiptRejected: "Профиль отклонён",
    receiptSuffixPrefix: ": решение записано (событие ",
    receiptSuffixEnd: ").",
    detailTitle: "Проверка поставщика",
    detailLoading: "Загружаем профиль…",
    accessRestricted:
      "Доступ к проверке профиля ограничен: у этой учётной записи нет доверенной роли модератора.",
    notFoundTitle: "Профиль недоступен",
    notFoundDescription:
      "Профиль не найден, уже рассмотрен или находится вне вашего доступа.",
    notFoundMessage: "Профиль недоступен или уже рассмотрен.",
    headingPrefix: "Проверка · ",
    descriptionPrefix: "Организация ",
    descriptionSuffix: " · заявка профиля локального демо-контура",
    orgNotice:
      "В локальном контуре нет реальной бизнес-проверки, документов или реестров. Ни одно действие здесь не удостоверяет качество товара и не разрешает реальные закупки.",
    dataTitle: "Данные на рассмотрении",
    cityLabel: "Город",
    cityUnknown: "Не указан в локальном профиле",
    categoriesLabel: "Категории",
    categoriesUnknown: "Не указаны в локальном профиле",
    documentsLabel: "Документы",
    documentsUnknown: "Не загружались",
    reasonLabel: "Причина решения",
    reasonPlaceholder: "Причина обязательна для одобрения и отклонения",
    approve: "Одобрить",
    reject: "Отклонить",
    requestInfo: "Запросить сведения",
    requestInfoReason:
      "В локальном демо адаптер поддерживает только одобрение и отклонение: запрос сведений не подключён.",
    reasonNote:
      "Причина обязательна и записывается в append-only журнал. Исправление — только новым компенсирующим событием.",
    historyTitle: "История проверки",
    historyCreated: "Заявка профиля создана",
    historyCreatedSuffix: " · поставщик",
    historyWaiting: "Ожидает решения модератора",
    historyWaitingSuffix: " · синтетический локальный пример",
    historyFooter:
      "Реальная история решений хранится в приватной append-only схеме; экран показывает только безопасный статус.",
  },
  health: {
    title: "Наблюдаемость",
    description:
      "Проверка доступности локального контура из этой сессии и редактированный журнал.",
    recheck: "Перепроверить",
    notice:
      "Внешний мониторинг, оповещения, пейджер и сбор логов не подключены. Экран показывает только доступность локальных вызовов из текущей сессии; это не health-эндпоинт staging или production и не доказательство их работы.",
    error: "Не удалось выполнить локальную проверку наблюдаемости.",
    loading: "Выполняем локальную проверку…",
    overallTitle: "Состояние локального контура",
    snapshotPrefix: "Снимок: ",
    snapshotFreshnessPrefix: " · оценка свежести: ",
    snapshotFreshnessNote:
      ". Свежесть ограничена: старое наблюдение не считается текущим; оценка обновляется без новых вызовов.",
    dependenciesTable: "Состояние зависимостей локального контура",
    caption: "Доступность зависимостей и безопасная причина",
    contour: "Контур",
    state: "Состояние",
    latency: "Задержка",
    observed: "Наблюдение",
    reason: "Причина",
    optionalSuffix: " · необязательный",
    latencySuffix: " мс",
    staleSuffix: " · устарело",
    alertsTitle: "Локальные предупреждения",
    alertsBody:
      "Правила вычисляются на этой странице. Уведомления никому не отправляются.",
    noAlerts: "Локальных предупреждений нет.",
    alertsAria: "Локальные предупреждения",
    critical: "Критично",
    attention: "Внимание",
    logTitle: "Редактированный локальный журнал",
    logBody:
      "Только разрешённые поля: уровень, событие, correlation id, маршрут, безопасный код ошибки, длительность и счётчик. Почта, токены, payload и свободный текст отбрасываются до отображения.",
    logAria: "Редактированные события локального журнала",
    footer:
      "Экран не заменяет мониторинг, дежурство, retention и оповещения. Подключение реального провайдера требует отдельного решения владельца и проверки на staging/pilot.",
  },
  notifications: {
    title: "Уведомления",
    description: "Локальная очередь доставки in-app уведомлений. Внешних каналов нет.",
    notice:
      "Это локальная очередь: email, SMS, push и мессенджеры не подключены. Доставка и ошибка лишь фиксируют попытку в локальном контуре. Получатель показан ролью, без идентификатора пользователя и без содержимого события.",
    activeOnly: "Только требующие действия",
    deliverSuccess: "Попытка доставки записана локально. Внешних отправок не было.",
    deadLetter: "Предел попыток достигнут: запись переведена в dead-letter.",
    failureRecordedPrefix: "Ошибка записана локально. Попыток: ",
    failureRecordedEnd: ".",
    empty: "Локальная очередь уведомлений пуста.",
    tableLabel: "Локальная очередь уведомлений",
    caption: "Локальная очередь уведомлений",
    event: "Событие",
    object: "Объект",
    recipient: "Получатель",
    state: "Состояние",
    attempts: "Попытки",
    error: "Ошибка",
    created: "Создано",
    objectVersionPrefix: " · версия ",
    deliver: "Доставить локально",
    recordFailure: "Ошибка",
    noMoreAttempts: "Попыток больше нет",
    loadMoreLoading: "Загружаем ещё…",
    loadMore: "Показать ещё",
    failureTitle: "Записать локальную ошибку доставки",
    failureBody:
      "Причина нужна для локального журнала. После третьей ошибки запись переходит в dead-letter; получатель и решение по закупке не меняются.",
    failureReasonLabel: "Причина ошибки",
    failureReasonPlaceholder: "Например, локальная проверка не пройдена",
    failureAction: "Записать ошибку",
    cancel: "Отмена",
    footer:
      "Очередь не отправляет сообщения, не подтверждает закупку, не оплачивает и не планирует доставку. Ретраи ограничены локальным контуром.",
    loading: "Загружаем локальную очередь уведомлений…",
  },
  audit: {
    eyebrow: "Оператор · локальный контур",
    accessRestricted: "Доступ к журналу ограничен (демо).",
    title: "Журнал действий",
    description:
      "Неизменяемая история локальной демо-сессии. Исправления — новыми компенсирующими событиями.",
    notice:
      "Журнал только добавляется. Он не содержит секретов, токенов, персональных контактов, SQL и чужих данных; время указано в локальной демо-зоне.",
    searchAria: "Поиск в журнале",
    searchPlaceholder: "Сущность или тип события",
    periodAria: "Период журнала",
    allDates: "Все даты",
    emptyNoEvents: "Событий пока нет. Совершите действие под другой демо-ролью.",
    emptyFiltered: "По этому фильтру событий нет.",
    tableLabel: "Журнал событий",
    caption: "Журнал событий локальной демо-сессии",
    timeHeader: "Время · локальная зона",
    event: "Событие",
    actor: "Субъект",
    entity: "Сущность / версия",
    result: "Итог",
    dataTime: "Время",
    recorded: "Записано",
    footer:
      "Журнал не показывает секреты, токены, персональные контакты, SQL и чужие данные.",
  },
  operator: {
    accessDenied: "Текущая демо-роль не имеет доступа к кабинету оператора.",
    caption: "Очередь демо-поставщиков",
    supplier: "Поставщик",
    zones: "Зоны",
    storefront: "Витрина",
    minimumOrder: "Мин. заказ",
    draftDemo: "черновик (демо)",
    footerPrefix: "Всего демо-предложений: ",
    footerEnd: ". Оператор не редактирует цены и заказы.",
  },
};

export const adminKk: AdminMessages = {
  shared: {
    eyebrow: "Әкімші · жергілікті контур",
    panelTitle: "Платформа панелі",
    panelDescription: "Қолжетімділік тек сенімді серверлік модератор рөлімен беріледі.",
    retryAccess: "Өкілеттікті қайта тексеру",
    toHome: "Басты бетке",
    accessRestricted:
      "Платформа панеліне қолжетімділік шектелген: бұл тіркелгіде сенімді модератор рөлі жоқ. Клиенттік жалаушалар, metadata және демо-персоналар өкілеттік бермейді.",
    backHome: "Басты бетке оралу →",
    checkingAccess: "Әкімші өкілеттігі тексерілуде…",
    notFoundTitle: "Бөлім табылмады",
    notFoundDescription: "Жергілікті демода әкімші панелінің мұндай бөлімі жоқ.",
    notFoundMessage: "Бөлім табылмады.",
    toOverview: "Платформа шолуына",
    dataUnavailable: "Деректер қолжетімсіз",
    retryLoad: "Жүктеуді қайталау",
    notLoaded: "Деректер әлі жүктелмеді.",
    allOrganizations: "Барлық ұйымдар",
    allCases: "Барлық өтініштер",
    typeBuyer: "Сатып алушы",
    typeSupplier: "Жеткізуші",
    verify: "Тексеру",
    action: "Әрекет",
    category: "Санат",
    type: "Түрі",
    organization: "Ұйым",
    state: "Мәртебесі",
    verificationHeader: "Тексеру",
    verification: {
      draft: "Жоба",
      pending: "Қаралуда",
      approved: "Мақұлданды",
      rejected: "Қабылданбады",
      notDeclared: "Мәлімделмеген",
    },
  },
  overview: {
    title: "Платформа бақылауда",
    description: "Шешім кезектері, түсімнің әшекейлік көрсеткіштері емес.",
    auditAction: "Әрекеттер журналы",
    summaryAria: "Платформа қорытындысы",
    statVendorEyebrow: "Жеткізушілерді тексеру",
    statPendingLabel: "Шешім күтуде",
    statCatalogEyebrow: "Каталог",
    statOffersLabel: "Көрінетін ұсыныстар",
    statRequestsEyebrow: "Көрінетін өтінімдер",
    statRequestsLabel: "Нақты мәмілелер емес",
    statExternalEyebrow: "Сыртқы операциялар",
    statExternalLabel: "Қосылмаған",
    recentTitle: "Соңғы көрінетін өтінімдер",
    allRequests: "Барлық өтінімдер →",
    noVisibleRequests: "Көрінетін өтінімдер жоқ.",
    linesPrefix: " · жол: ",
    gatesMiniTitle: "Операциялық рұқсаттар",
    allGates: "Барлық рұқсаттар →",
    demoToolsTitle: "Демо-құралдар",
    demoToolsBody:
      "Оператордың синтетикалық кезегі серверлік контурды пайдаланбайды және бөгде ұйымдарды көрсетпейді.",
    demoQueueLink: "Оператордың демо-кезегі →",
    accessNotice:
      "Қолжетімділік сенімді серверлік рөлмен беріледі. Демо-рөлдер панеліндегі «Әкімші» таңдауы авторизация болып саналмайды.",
    loading: "Қолжетімді деректер жүктелуде…",
  },
  gates: {
    title: "Операциялық рұқсаттар",
    description: "Ақпараттық бет. «production қосу» ауыстырғышы жоқ.",
    notice:
      "Бұл дизайн жария іске қосуға, нақты мәмілелерге, сыртқы хабарламаларға немесе нақты деректермен жұмысқа рұқсат бермейді.",
    tableLabel: "Платформаның операциялық рұқсаттары",
    caption: "Сыртқы контурлардың дайындығы",
    contour: "Контур",
    state: "Күйі",
    available: "Не қолжетімді",
    nextStep: "Келесі қадам",
    footer:
      "Күйлер тек синтетикалық деректердегі жергілікті прототипті сипаттайды. Staging, pilot және production бөлек қосылмаған және бұл экранмен тексерілмеген.",
    rows: {
      catalog: {
        area: "Каталог және сатып алулар",
        stateLabel: "Жергілікті мысал",
        available: "Синтетикалық сценарийлер",
        nextStep: "Жергілікті тексерулер",
      },
      payments: {
        area: "Төлемдер",
        stateLabel: "Қосылмаған",
        available: "Ешқандай шегерім мен қайтарым жоқ",
        nextStep: "Заңдық және провайдерлік дайындық",
      },
      delivery: {
        area: "Жеткізу",
        stateLabel: "Қосылмаған",
        available: "Шарттар дерек ретінде, уәде емес",
        nextStep: "Расталған процесс және рұқсат",
      },
      messages: {
        area: "Хабарламалар",
        stateLabel: "Тек жергілікті",
        available: "Ешқандай сыртқы жіберу жоқ",
        nextStep: "Провайдер және алушының келісімі",
      },
      verification: {
        area: "Жеткізушілерді тексеру",
        stateLabel: "Жергілікті мәртебе",
        available: "Синтетикалық профильдер",
        nextStep: "Нақты бизнес-тексеру және құжаттар",
      },
    },
  },
  organizations: {
    title: "Ұйымдар",
    description:
      "Ұйым профилі, қатысушылар және қолжетімділік шешімі — бөлек субъектілер. Мұнда тек RLS арқылы қолжетімді қорытынды.",
    searchAria: "Ұйымдарды іздеу",
    searchPlaceholder: "Ұйым атауы",
    typeAria: "Ұйым түрі",
    allTypes: "Барлық түрлер",
    empty: "Бұл сүзгі бойынша ұйымдар жоқ.",
    tableLabel: "Ұйымдар және қолжетімділік",
    caption: "Ағымдағы тіркелгіге көрінетін ұйымдар",
    myRole: "Менің рөлім",
    access: "Қолжетімділік",
    noScreen: "Бұл жазбаның экраны жоқ",
    noScreenReason: "Ұйымның толық экраны жергілікті демода қосылмаған.",
    notice:
      "Ұйым түрі мен рөлді дерекқор тағайындайды. Әкімші толық деректерді көру үшін сатып алушы немесе жеткізуші болып кетпейді және рөлдерді клиенттік metadata арқылы өзгертпейді.",
    accessLocalExample: "Жергілікті мысал",
    accessNoPublicPublication: "Жария жарияланымсыз",
    loading: "Ұйымдар жүктелуде…",
  },
  catalog: {
    title: "Тексерудегі каталог",
    description:
      "Жариялау және бақылаулардың өзектілігі — бөлек осьтер. Тауар бойынша шешім жеткізушіні тексеруді алмастырмайды.",
    noticeInfo:
      "Жариялау негізін және бақылаулардың өзектілігін көрсету. Тауарды қауіпсіз, сертификатталған немесе брондалған деп белгілемеу.",
    noticeWarn:
      "Жеткізуші профилін мақұлдау тауарды автоматты түрде жарияламайды. Жергілікті контурда жариялау, түзету немесе жариялаудан алу әрекеті жоқ.",
    priceFresh: "Баға өзекті",
    priceStale: "Баға ескірген — растау қажет",
    priceUnknown: "Жаңарту уақыты белгісіз",
    availabilityUnknown: "Бар-жоғы көрсетілмеген",
    availInStock: "Қолжетімді",
    availLowStock: "Аз",
    availOutOfStock: "Қолжетімсіз",
    availOnRequest: "Тапсырыс бойынша",
    availabilityStalePrefix: "Тексеруді қажет етеді: бұрын «",
    availabilityStaleSuffix: "»",
    availabilityUnconfirmed: "Бар-жоғы расталмаған",
    empty: "Көрінетін каталог ұсыныстары жоқ.",
    tableLabel: "Тексерудегі ұсыныстар",
    caption: "Ағымдағы тіркелгіге көрінетін ұсыныстар",
    offer: "Ұсыныс",
    source: "Дереккөз",
    revision: "Редакция",
    publication: "Жариялау",
    price: "Баға",
    availability: "Бар-жоғы",
    published: "Жарияланды",
    draft: "Жоба",
    requestFix: "Түзету сұрау",
    requestFixReason:
      "Каталог бойынша шешім жергілікті демода қосылмаған: тек қарау қолжетімді.",
    priceUnspecified: "Көрсетілмеген",
    freshnessFresh: "бақылау өзекті",
    freshnessStale: "ескірген — растау қажет",
    freshnessUnknown: "жаңарту уақыты белгісіз",
    loading: "Ұсыныстар жүктелуде…",
  },
  requests: {
    title: "Өтінімдерді бақылау",
    description:
      "Сатып алушы шешімдерін өзгертпей, тәуелсіз топтар мен мәселелерге шолу.",
    summaryAria: "Өтінімдер қорытындысы",
    statRequestsEyebrow: "Мысалдағы өтінімдер",
    statRequestsLabel: "Нақты мәмілелер емес",
    statPendingEyebrow: "Шешім күтуде",
    statPendingLabel: "Демодағы submitted мәртебесі",
    statConflictsEyebrow: "Нұсқа қақтығыстары",
    statConflictsLabel: "Үнсіз қайта жазбаймыз",
    empty: "Көрінетін сұраныстар жоқ.",
    tableLabel: "Көрінетін өтінімдер",
    caption: "Ағымдағы тіркелгіге көрінетін өтінімдер",
    request: "Өтінім",
    buyer: "Сатып алушы",
    date: "Күні",
    status: "Мәртебесі",
    lines: "Жолдар",
    summaryMissing: "Қорытынды қосылмаған",
    summaryMissingReason:
      "Әкімшіге арналған жеке серверлік қорытынды жергілікті демода қосылмаған.",
    notice:
      "submitted мәртебесі сұранысты білдіреді, тапсырыс, төлем, брондау немесе жеткізу емес. Әкімші сатып алушының шешімін ұстап қалмайды және жолдарды үнсіз өзгертпейді.",
    statusSubmitted: "Жіберілді (демо)",
    loading: "Көрінетін өтінімдер жүктелуде…",
  },
  cases: {
    title: "Өтініштер",
    description:
      "Ерекше жағдайларды қолмен талдау. Автоматты қайтарымдар, төлемдер және сыртқы жіберулер жоқ.",
    notice:
      "Жергілікті контур: өтініштерді сенімді модератор қолмен ашады. Жазбалар, мәртебелер мен өтемақылар тек себебі бар жаңа жазбалар арқылы қосылады — тарих өңделмейді.",
    empty: "Өтініштер жоқ. Ерекше жағдайды талдау үшін төменде жергілікті өтініш ашыңыз.",
    tableLabel: "Қолдау өтініштері",
    caption: "Қолдау өтініштері",
    reference: "Сілтеме",
    summary: "Сипаттама",
    updated: "Жаңартылды",
    review: "Талдау",
    openTitle: "Жергілікті өтініш ашу",
    openBody:
      "Сілтеме өтінішті синтетикалық сатып алуға немесе қабылдауға байланыстырады. Сыртқы хабарламалар, қайтарымдар мен төлемдер жіберілмейді.",
    openSuccess: "Өтініш ашылды: жазба append-only журналға қосылды.",
    referenceLabel: "Сатып алуға немесе қабылдауға сілтеме",
    referencePlaceholder: "Мысалы, DEMO-CASE-01",
    summaryLabel: "Қысқа сипаттама",
    summaryPlaceholder: "Не байқалды: мысалы, 3 бөтелкенің 2-сі алынды",
    reasonLabel: "Ашу себебі",
    reasonPlaceholder: "Неге ерекше жағдай қолмен талдауды қажет етеді",
    openAction: "Өтініш ашу",
    footer:
      "Қайтарымдар, төлемдер, шегерімдер және сыртқа хабарламалар орындалмайды. Қаржылық және заңдық салдарлар бөлек рұқсатты қажет етеді.",
    loading: "Өтініштер жүктелуде…",
  },
  caseDetail: {
    eyebrow: "Өтініштер / талдау",
    title: "Өтінішті талдау",
    loading: "Өтініш жүктелуде…",
    notFoundTitle: "Өтініш қолжетімсіз",
    notFoundDescription: "Жазба табылмады немесе сіздің қолжетімділігіңізден тыс.",
    notFoundMessage: "Өтініш қолжетімсіз.",
    loadError: "Өтінішті жүктеу мүмкін болмады.",
    headingPrefix: "Өтініш · ",
    descriptionSuffix: " · қаржылық салдарсыз жергілікті жазба",
    notice:
      "Жергілікті талдау қайтарымдар, төлемдер, шегерімдер және сыртқа хабарламалар орындамайды. Қатені түзету — тек себебі бар жаңа өтеуші оқиға.",
    contextTitle: "Мәнмәтін",
    reference: "Сілтеме",
    category: "Санат",
    summary: "Сипаттама",
    opened: "Ашылды",
    updated: "Жаңартылды",
    versionPrefix: "Жазба нұсқасы ",
    versionSuffix:
      ". Әр әрекет өзекті нұсқаны талап етеді, әйтпесе сервер жазбаны ескірген деп қабылдамайды.",
    timelineTitle: "Өтініш тарихы",
    actorModerator: "платформа модераторы",
    actorServerRole: "серверлік рөл",
    correctionPrefix: "Оқиғаға түзету №",
    timelineFooter:
      "Журнал append-only: жазбалар өңделмейді және жойылмайды. Уақыт жергілікті демо-аймақта көрсетілген.",
    noteTitle: "Ішкі жазба",
    noteLabel: "Жазба",
    notePlaceholder: "Не тексерілді және не белгілі. Төлем деректері жоқ.",
    noteAction: "Жазба қосу",
    noteSuccess: "Жазба append-only журналға қосылды.",
    statusTitle: "Мәртебені өзгерту",
    statusBody:
      "Рұқсат етілген ауысулар: талдау бойынша алға немесе себебімен жұмысқа қайтару. Жабық өтінішті басқа мәртебеге секіртуге болмайды.",
    statusLabel: "Жаңа мәртебе",
    statusReasonLabel: "Өзгерту себебі",
    statusReasonPlaceholder: "Мәртебе неге өзгереді",
    statusAction: "Мәртебені өзгерту",
    statusSuccess: "Мәртебе себебі бар жаңа жазбамен өзгертілді.",
    compensationTitle: "Өтеуші жазба",
    compensationBody:
      "Журналдың нақты жазбасын өзгертпей түзетеді. Бір оқиғаны бір рет өтеуге болады; қате өтемақыны жаңа жазбамен түзетеді.",
    compensationTargetLabel: "Қай оқиғаны түзетеміз",
    compensationTargetPlaceholder: "Оқиғаны таңдаңыз",
    compensationReasonLabel: "Түзету себебі",
    compensationReasonPlaceholder: "Не дұрыс болды және түзетуді не растайды",
    compensationAction: "Өтемақыны жазу",
    compensationSuccess: "Өтеуші жазба қосылды. Тарих өзгерген жоқ.",
    allCompensated:
      "Барлық жазбалар өтелді. Жаңа жазбаны қосқаннан кейін түзетуге болады.",
    eventOptionPrefix: "№",
  },
  moderation: {
    queueTitle: "Модерация кезегі",
    queueBody:
      "Шешім күтіп тұрған профильдер. Қолжетімділікті сенімді серверлік рөл растайды, клиенттік жалауша емес.",
    serverRolePill: "Серверлік рөл бойынша қолжетімділік",
    checkingAccess: "Өкілеттік тексерілуде…",
    queueEmpty: "Тексеру күтіп тұрған профильдер жоқ.",
    queueTable: "Жеткізушілерді тексеру кезегі",
    submitted: "Берілді",
    queueFooter:
      "Шешім — жергілікті прототиптің ішкі мәртебесі. Ол заңдық верификация, сапа сертификациясы немесе нақты сатып алуға рұқсат болып саналмайды.",
    eyebrow: "Модерация / профиль",
    receiptTitle: "Профиль қаралды",
    receiptDescription: "Шешім жергілікті контурдың append-only журналына жазылды.",
    receiptApproved: "Профиль мақұлданды",
    receiptRejected: "Профиль қабылданбады",
    receiptSuffixPrefix: ": шешім жазылды (оқиға ",
    receiptSuffixEnd: ").",
    detailTitle: "Жеткізушіні тексеру",
    detailLoading: "Профиль жүктелуде…",
    accessRestricted:
      "Профильді тексеруге қолжетімділік шектелген: бұл тіркелгіде сенімді модератор рөлі жоқ.",
    notFoundTitle: "Профиль қолжетімсіз",
    notFoundDescription:
      "Профиль табылмады, қаралды немесе сіздің қолжетімділігіңізден тыс.",
    notFoundMessage: "Профиль қолжетімсіз немесе қаралды.",
    headingPrefix: "Тексеру · ",
    descriptionPrefix: "Ұйым ",
    descriptionSuffix: " · жергілікті демо-контурдың профиль өтінімі",
    orgNotice:
      "Жергілікті контурда нақты бизнес-тексеру, құжаттар немесе тізілімдер жоқ. Мұндағы ешбір әрекет тауар сапасын куәландырмайды және нақты сатып алуға рұқсат бермейді.",
    dataTitle: "Қараудағы деректер",
    cityLabel: "Қала",
    cityUnknown: "Жергілікті профильде көрсетілмеген",
    categoriesLabel: "Санаттар",
    categoriesUnknown: "Жергілікті профильде көрсетілмеген",
    documentsLabel: "Құжаттар",
    documentsUnknown: "Жүктелмеген",
    reasonLabel: "Шешім себебі",
    reasonPlaceholder: "Мақұлдау және қабылдамау үшін себеп міндетті",
    approve: "Мақұлдау",
    reject: "Қабылдамау",
    requestInfo: "Мәлімет сұрау",
    requestInfoReason:
      "Жергілікті демода адаптер тек мақұлдау мен қабылдамауды қолдайды: мәлімет сұрау қосылмаған.",
    reasonNote:
      "Себеп міндетті және append-only журналға жазылады. Түзету — тек себебі бар жаңа өтеуші оқиға.",
    historyTitle: "Тексеру тарихы",
    historyCreated: "Профиль өтінімі жасалды",
    historyCreatedSuffix: " · жеткізуші",
    historyWaiting: "Модератор шешімін күтуде",
    historyWaitingSuffix: " · синтетикалық жергілікті мысал",
    historyFooter:
      "Нақты шешім тарихы жеке append-only схемада сақталады; экран тек қауіпсіз мәртебені көрсетеді.",
  },
  health: {
    title: "Бақыланушылық",
    description:
      "Осы сессиядан жергілікті контурдың қолжетімділігін тексеру және өңделген журнал.",
    recheck: "Қайта тексеру",
    notice:
      "Сыртқы мониторинг, ескертулер, пейджер және лог жинау қосылмаған. Экран тек ағымдағы сессиядан жергілікті шақырулардың қолжетімділігін көрсетеді; бұл staging немесе production health-эндпоинті емес және олардың жұмысын дәлелдемейді.",
    error: "Жергілікті бақылау тексеруін орындау мүмкін болмады.",
    loading: "Жергілікті тексеру орындалуда…",
    overallTitle: "Жергілікті контур күйі",
    snapshotPrefix: "Сурет: ",
    snapshotFreshnessPrefix: " · өзектілік бағасы: ",
    snapshotFreshnessNote:
      ". Өзектілік шектеулі: ескі бақылау ағымдағы деп саналмайды; баға жаңа шақыруларсыз жаңарады.",
    dependenciesTable: "Жергілікті контур тәуелділіктерінің күйі",
    caption: "Тәуелділіктердің қолжетімділігі және қауіпсіз себеп",
    contour: "Контур",
    state: "Күйі",
    latency: "Кідіріс",
    observed: "Бақылау",
    reason: "Себебі",
    optionalSuffix: " · міндетті емес",
    latencySuffix: " мс",
    staleSuffix: " · ескірген",
    alertsTitle: "Жергілікті ескертулер",
    alertsBody: "Ережелер осы бетте есептеледі. Хабарламалар ешкімге жіберілмейді.",
    noAlerts: "Жергілікті ескертулер жоқ.",
    alertsAria: "Жергілікті ескертулер",
    critical: "Сыни",
    attention: "Назар",
    logTitle: "Өңделген жергілікті журнал",
    logBody:
      "Тек рұқсат етілген өрістер: деңгей, оқиға, correlation id, маршрут, қауіпсіз қате коды, ұзақтық және есептегіш. Пошта, токендер, payload және еркін мәтін көрсетуге дейін алынып тасталады.",
    logAria: "Жергілікті журналдың өңделген оқиғалары",
    footer:
      "Экран мониторингті, кезекшілікті, retention және ескертулерді алмастырмайды. Нақты провайдерді қосу иесінің жеке шешімін және staging/pilot тексеруін талап етеді.",
  },
  notifications: {
    title: "Хабарламалар",
    description:
      "In-app хабарламаларды жеткізудің жергілікті кезегі. Сыртқы арналар жоқ.",
    notice:
      "Бұл жергілікті кезек: email, SMS, push және мессенджерлер қосылмаған. Жеткізу мен қате тек жергілікті контурдағы әрекетті тіркейді. Алушы пайдаланушы идентификаторынсыз және оқиға мазмұнынсыз рөл ретінде көрсетіледі.",
    activeOnly: "Тек әрекетті қажет ететіндер",
    deliverSuccess: "Жеткізу әрекеті жергілікті тіркелді. Сыртқы жіберулер болған жоқ.",
    deadLetter: "Әрекет шегіне жетті: жазба dead-letter күйіне көшірілді.",
    failureRecordedPrefix: "Қате жергілікті тіркелді. Әрекеттер: ",
    failureRecordedEnd: ".",
    empty: "Хабарламалардың жергілікті кезегі бос.",
    tableLabel: "Хабарламалардың жергілікті кезегі",
    caption: "Хабарламалардың жергілікті кезегі",
    event: "Оқиға",
    object: "Нысан",
    recipient: "Алушы",
    state: "Күйі",
    attempts: "Әрекеттер",
    error: "Қате",
    created: "Жасалды",
    objectVersionPrefix: " · нұсқа ",
    deliver: "Жергілікті жеткізу",
    recordFailure: "Қате",
    noMoreAttempts: "Әрекеттер қалмады",
    loadMoreLoading: "Тағы жүктелуде…",
    loadMore: "Тағы көрсету",
    failureTitle: "Жеткізудің жергілікті қатесін жазу",
    failureBody:
      "Себеп жергілікті журналға қажет. Үшінші қатеден кейін жазба dead-letter күйіне көшеді; алушы мен сатып алу шешімі өзгермейді.",
    failureReasonLabel: "Қате себебі",
    failureReasonPlaceholder: "Мысалы, жергілікті тексеру өтпеді",
    failureAction: "Қатені жазу",
    cancel: "Болдырмау",
    footer:
      "Кезек хабарлама жібермейді, сатып алуды растамайды, төлем жасамайды және жеткізуді жоспарламайды. Қайталаулар жергілікті контурмен шектелген.",
    loading: "Хабарламалардың жергілікті кезегі жүктелуде…",
  },
  audit: {
    eyebrow: "Оператор · жергілікті контур",
    accessRestricted: "Журналға қолжетімділік шектелген (демо).",
    title: "Әрекеттер журналы",
    description:
      "Жергілікті демо-сессияның өзгертілмейтін тарихы. Түзетулер — жаңа өтеуші оқиғалармен.",
    notice:
      "Журнал тек қосылады. Ол құпияларды, токендерді, жеке байланыстарды, SQL және бөгде деректерді қамтымайды; уақыт жергілікті демо-аймақта көрсетілген.",
    searchAria: "Журналдан іздеу",
    searchPlaceholder: "Субъект немесе оқиға түрі",
    periodAria: "Журнал кезеңі",
    allDates: "Барлық күндер",
    emptyNoEvents: "Әзірге оқиғалар жоқ. Басқа демо-рөлде әрекет жасаңыз.",
    emptyFiltered: "Бұл сүзгі бойынша оқиғалар жоқ.",
    tableLabel: "Оқиғалар журналы",
    caption: "Жергілікті демо-сессияның оқиғалар журналы",
    timeHeader: "Уақыт · жергілікті аймақ",
    event: "Оқиға",
    actor: "Әрекет етуші",
    entity: "Нысан / нұсқа",
    result: "Нәтиже",
    dataTime: "Уақыт",
    recorded: "Жазылды",
    footer:
      "Журнал құпияларды, токендерді, жеке байланыстарды, SQL және бөгде деректерді көрсетпейді.",
  },
  operator: {
    accessDenied: "Ағымдағы демо-рөлде оператор кабинетіне қолжетімділік жоқ.",
    caption: "Демо-жеткізушілер кезегі",
    supplier: "Жеткізуші",
    zones: "Аймақтар",
    storefront: "Витрина",
    minimumOrder: "Мин. тапсырыс",
    draftDemo: "жоба (демо)",
    footerPrefix: "Барлық демо-ұсыныстар: ",
    footerEnd: ". Оператор бағалар мен тапсырыстарды өңдемейді.",
  },
};
