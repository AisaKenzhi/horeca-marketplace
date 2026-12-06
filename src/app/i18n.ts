/**
 * UI message catalogue.
 *
 * All user-facing strings for the demo surfaces live here (LOC-01 moved the
 * remaining hard-coded Russian copy out of components, LOC-02 added English).
 * Russian is the default; Kazakh and English are real translations, still
 * pending a native-speaker pass before a live pilot — neither is ever an alias
 * of Russian.
 */

import type { BuyerMessages } from "@/app/i18n/buyer";
import { buyerEn, buyerKk, buyerRu } from "@/app/i18n/buyer";
import type { SupplierMessages } from "@/app/i18n/supplier";
import { supplierEn, supplierKk, supplierRu } from "@/app/i18n/supplier";
import type { AdminMessages } from "@/app/i18n/admin";
import { adminEn, adminKk, adminRu } from "@/app/i18n/admin";
import { kkBase } from "@/app/i18n/kk";
import { enBase } from "@/app/i18n/en";
import { PUBLIC_ROUTES, SITE_NAME } from "@/app/seoStatic";

export type Locale = "ru" | "kk" | "en";

export const LOCALES: readonly Locale[] = ["ru", "kk", "en"];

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
    readonly organization: string;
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
    readonly title: string;
    readonly lead: string;
    readonly continueShopping: string;
    readonly goodsLabel: string;
    readonly groupBySupplierIntro: string;
    readonly noDeliveryKnown: string;
    readonly notOneBill: string;
    readonly blockers: string;
    readonly blockerQuantityNotPositive: string;
    readonly blockerBelowMoq: string;
    readonly blockerStepMultiple: string;
    readonly blockerArchived: string;
    readonly blockerPriceUnknown: string;
    readonly blockerPriceStale: string;
    readonly blockerPriceChanged: string;
    readonly blockerAvailabilityUnknown: string;
    readonly blockerAvailabilityStale: string;
    readonly blockerAvailabilityFreshnessUnknown: string;
    readonly blockerAvailabilityNotInStock: string;
    readonly blockerMinimumNotMet: string;
    readonly blockerZoneNotCovered: string;
    readonly blockerZoneUnknown: string;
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
    readonly deliveryUnknown: string;
    readonly deliveryUnknownNote: string;
    readonly totalWithoutDelivery: string;
    readonly notAPayment: string;
    readonly staleConsent: string;
    readonly noLocation: string;
    readonly noReady: string;
    readonly footerNote: string;
    readonly ready: string;
    readonly needsClarification: string;
    readonly heldInBasket: string;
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
  /** Saved lists: a draft composition, never a frozen price. */
  readonly lists: {
    readonly eyebrow: string;
    readonly title: string;
    readonly lead: string;
    readonly newList: string;
    readonly newListUnavailable: string;
    readonly empty: string;
    readonly emptyPositions: string;
    readonly addWithRecheck: string;
    readonly cardNote: string;
    readonly note: string;
    readonly permission: string;
    readonly addedPrefix: string;
    readonly notAddedPrefix: string;
    readonly recheckNote: string;
    readonly itemsCaption: string;
    readonly positionUnavailable: string;
  };
  /** Local-only inbox. External channels are unavailable. */
  readonly notifications: {
    readonly eyebrow: string;
    readonly title: string;
    readonly lead: string;
    readonly markAll: string;
    readonly empty: string;
    readonly read: string;
    readonly readAction: string;
    readonly channel: string;
    readonly notice: string;
    readonly unavailable: string;
    readonly readStateNote: string;
  };
  /** Organisation basics and explicit location selection (tenant scoped). */
  readonly settings: {
    readonly eyebrow: string;
    readonly title: string;
    readonly lead: string;
    readonly tabsLabel: string;
    readonly tabOrg: string;
    readonly tabTeam: string;
    readonly tabDocuments: string;
    readonly orgHeading: string;
    readonly nameLabel: string;
    readonly cityLabel: string;
    readonly typeLabel: string;
    readonly requisitesLabel: string;
    readonly requisitesValue: string;
    readonly requisitesHint: string;
    readonly notStated: string;
    readonly save: string;
    readonly saveUnavailable: string;
    readonly locationsHeading: string;
    readonly addLocation: string;
    readonly addLocationUnavailable: string;
    readonly locationsEmpty: string;
    readonly selected: string;
    readonly choose: string;
    readonly chooseLabel: string;
    readonly locationNote: string;
    readonly exactLocationNote: string;
    readonly readOnly: string;
    readonly buyerOnly: string;
    readonly selectedStatus: string;
  };
  /** Organisation team roster. Roles/invites are unavailable in the demo. */
  readonly team: {
    readonly title: string;
    readonly lead: string;
    readonly notice: string;
    readonly caption: string;
    readonly colMember: string;
    readonly colRole: string;
    readonly colStatus: string;
    readonly colAction: string;
    readonly you: string;
    readonly active: string;
    readonly lastOwner: string;
    readonly changeRole: string;
    readonly invite: string;
    readonly inviteNote: string;
    readonly unavailableNote: string;
    readonly nonOwner: string;
    readonly empty: string;
    readonly buyerOnly: string;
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
    readonly title: string;
    readonly lead: string;
    readonly newProcurement: string;
    readonly parentLabel: string;
    readonly subordersLabel: string;
    readonly groupLabel: string;
    readonly open: string;
    readonly reorder: string;
    readonly timeline: string;
    readonly confirmedVersion: string;
    readonly proposalWasBecame: string;
    readonly accept: string;
    readonly reject: string;
    readonly decisionRecorded: string;
    readonly statsLabel: string;
    readonly statsDecision: string;
    readonly statsDecisionHint: string;
    readonly statsActive: string;
    readonly statsActiveHint: string;
    readonly statsDone: string;
    readonly statsDoneHint: string;
    readonly tabsLabel: string;
    readonly tabAll: string;
    readonly tabDecision: string;
    readonly tabReceiving: string;
    readonly colSupplier: string;
    readonly colState: string;
    readonly colGoods: string;
    readonly colAction: string;
    readonly goodsUnknown: string;
    readonly goodsTotalLabel: string;
    readonly proposedGoods: string;
    readonly noneInFilter: string;
    readonly summaryNotOneBill: string;
    readonly detailEyebrow: string;
    readonly summaryHeading: string;
    readonly summaryDelivery: string;
    readonly summaryNotDefined: string;
    readonly events: string;
    readonly revisionBefore: string;
    readonly revisionAfter: string;
    readonly revisionFuture: string;
    readonly revisionConsent: string;
    readonly revisionDifference: string;
    readonly cancelBranch: string;
    readonly cancelBranchNote: string;
    readonly readOnlyNote: string;
    readonly parentNotice: string;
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
    readonly navOverview: string;
    readonly navOrders: string;
    readonly navCatalog: string;
    readonly navImport: string;
    readonly navConditions: string;
    readonly navProfile: string;
    readonly mobileSheet: string;
    readonly mobileAria: string;
  };
  readonly operator: {
    readonly heading: string;
    readonly readonlyNotice: string;
    readonly queue: string;
  };
  readonly admin: {
    readonly navOverview: string;
    readonly navOrganizations: string;
    readonly navCatalog: string;
    readonly navRequests: string;
    readonly navCases: string;
    readonly navNotifications: string;
    readonly navAudit: string;
    readonly navGates: string;
    readonly navHealth: string;
    readonly mobileSheet: string;
    readonly mobileAria: string;
  };
  readonly statuses: {
    readonly fulfillment: string;
    readonly agreement: string;
    readonly payment: string;
  };
  /**
   * Locale-aware names for domain lifecycle states. The domain keeps the
   * canonical state values; presentation labels live here so a Kazakh view
   * never prints Russian status text.
   */
  readonly statusLabels: {
    readonly suborder: {
      readonly draft: string;
      readonly submitted: string;
      readonly awaiting_supplier: string;
      readonly change_proposed: string;
      readonly awaiting_buyer_decision: string;
      readonly confirmed: string;
      readonly partially_confirmed: string;
      readonly rejected: string;
      readonly expired: string;
      readonly cancelled: string;
    };
    readonly fulfillment: {
      readonly not_started: string;
      readonly packing: string;
      readonly ready_for_handover: string;
      readonly shipped: string;
      readonly delivered: string;
      readonly receiving: string;
      readonly completed: string;
    };
    readonly payment: {
      readonly not_processed: string;
      readonly not_applicable_demo: string;
    };
  };
  /** Locale-aware labels for timestamped observations and pack badges. */
  readonly format: {
    readonly availability: {
      readonly inStock: string;
      readonly lowStock: string;
      readonly outOfStock: string;
      readonly onRequest: string;
    };
    readonly availabilityUnknown: string;
    readonly units: {
      readonly kg: string;
      readonly l: string;
      readonly piece: string;
    };
    readonly justNow: string;
    readonly hoursAgoSuffix: string;
    readonly daysAgoSuffix: string;
  };
  /**
   * Public buyer landing. Every claim is about a local, synthetic prototype;
   * nothing here advertises a live marketplace or a real transaction.
   */
  readonly landing: {
    readonly authLabel: string;
    readonly loginClient: string;
    readonly loginSupplier: string;
    readonly heroEyebrow: string;
    readonly heroTitle: string;
    readonly heroTitleAccent: string;
    readonly heroLead: string;
    readonly ctaCatalog: string;
    readonly ctaHowItWorks: string;
    readonly heroNote: string;
    readonly floatBasketTitle: string;
    readonly floatBasketSubtitle: string;
    readonly floatBasketRows: readonly {
      readonly label: string;
      readonly note: string;
    }[];
    readonly floatBasketFooter: string;
    readonly floatChangesTitle: string;
    readonly floatChangesBody: string;
    readonly highlights: readonly { readonly title: string; readonly body: string }[];
    readonly categoriesEyebrow: string;
    readonly categoriesTitle: string;
    readonly categoriesIntro: string;
    readonly categoryNames: readonly string[];
    readonly categoryNotes: readonly string[];
    readonly stepsTitle: string;
    readonly stepsIntro: string;
    readonly steps: readonly { readonly title: string; readonly body: string }[];
    readonly supplierCtaEyebrow: string;
    readonly supplierCtaTitle: string;
    readonly supplierCtaBody: string;
    readonly supplierCtaAction: string;
  };
  readonly forSuppliers: {
    readonly heroEyebrow: string;
    readonly heroTitle: string;
    readonly heroTitleAccent: string;
    readonly heroLead: string;
    readonly ctaRegister: string;
    readonly ctaCabinet: string;
    readonly heroNote: string;
    readonly floatRequestsTitle: string;
    readonly floatRequestsSubtitle: string;
    readonly floatRequestRows: readonly {
      readonly label: string;
      readonly note: string;
    }[];
    readonly floatRequestsFooter: string;
    readonly floatChangesTitle: string;
    readonly floatChangesBody: string;
    readonly valuesEyebrow: string;
    readonly valuesTitle: string;
    readonly values: readonly { readonly title: string; readonly body: string }[];
    readonly stepsTitle: string;
    readonly steps: readonly string[];
    readonly limitsTitle: string;
    readonly limits: readonly string[];
    readonly ctaEyebrow: string;
    readonly ctaTitle: string;
    readonly ctaBody: string;
    readonly ctaAction: string;
  };
  readonly about: {
    readonly eyebrow: string;
    readonly title: string;
    readonly titleAccent: string;
    readonly lead: string;
    readonly faqTitle: string;
    readonly faq: readonly { readonly q: string; readonly a: string }[];
  };
  /**
   * The "I am a buyer / I am a supplier" choice is an interface hint for the
   * next step only. It is never sent to the server and never grants a role.
   */
  readonly accountIntent: {
    readonly legend: string;
    readonly buyer: string;
    readonly buyerHint: string;
    readonly supplier: string;
    readonly supplierHint: string;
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
  /** Shell chrome shared by the public site and all three workspace sides. */
  readonly shell: {
    readonly roleBuyer: string;
    readonly roleSupplier: string;
    readonly roleOperator: string;
    readonly primaryNav: string;
    readonly menu: string;
    readonly demoSpace: string;
    readonly notifications: string;
    readonly notificationsUnreadPrefix: string;
    readonly helpTitle: string;
    readonly helpBody: string;
    readonly about: string;
    readonly sidebarFootLine1: string;
    readonly sidebarFootLine2: string;
    readonly footerConcept: string;
    readonly notFound: string;
    readonly personaLabel: string;
    readonly personaRoleLabel: string;
    readonly locationNotChosen: string;
    readonly initialsFallback: string;
    readonly languageLabel: string;
    readonly languageRu: string;
    readonly languageKk: string;
    readonly languageEn: string;
    readonly brandTaglineFirst: string;
    readonly brandTaglineSecond: string;
  };
  /** Public chrome above and below the landing pages. */
  readonly publicChrome: {
    readonly catalog: string;
    readonly suppliers: string;
    readonly howItWorks: string;
    readonly login: string;
    readonly startBuying: string;
    readonly footerNote: string;
    readonly about: string;
    readonly rulesPrivacy: string;
    readonly country: string;
  };
  /** Honest empty state when the local Supabase admin contour is absent. */
  readonly adminGate: {
    readonly eyebrow: string;
    readonly title: string;
    readonly description: string;
    readonly notice: string;
    /** Shown only in the opt-in review build (VITE_ENABLE_DEMO_TOOLS). */
    readonly queueHint: string;
    readonly openQueue: string;
    readonly about: string;
  };
  /** SEO-01: per-route document metadata for the public pages. */
  readonly seo: {
    readonly siteName: string;
    readonly home: { readonly title: string; readonly description: string };
    readonly about: { readonly title: string; readonly description: string };
    readonly forSuppliers: { readonly title: string; readonly description: string };
  };
  /** Strings extracted from buyer screens by LOC-01. */
  readonly buyerScreens: BuyerMessages;
  /** Strings extracted from supplier screens by LOC-01. */
  readonly supplierScreens: SupplierMessages;
  /** Strings extracted from platform and session screens by LOC-01. */
  readonly adminScreens: AdminMessages;
}

/** Single source of truth for the Russian SEO copy: the build reads the same list. */
function publicRouteCopy(path: string): { title: string; description: string } {
  const route = PUBLIC_ROUTES.find((entry) => entry.path === path);
  if (!route) throw new Error(`Missing SEO copy for public route ${path}`);
  return { title: route.title, description: route.description };
}

const ru: Messages = {
  app: {
    title: "Aspazo — закупки для HoReCa",
    subtitle: "B2B-закупки для заведений",
    demoBanner: "Заказы, оплата и сообщения пока не отправляются.",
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
    organization: "Организация",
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
    submitDemo: "Отправить",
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
    demoOnly: "Локально",
  },
  catalog: {
    heading: "Всё для вашей кухни",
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
    supplierDeclaration: "заявление поставщика, не подтверждённый тариф",
    freeFrom: "порог бесплатной доставки",
    zoneMatch: "совпадает с заявленной зоной — не подтверждение доставки",
    zoneNotCovered: "не входит в заявленные зоны — доставка не покрывает точку",
    zoneUnknownSelected: "поставщик не указал зоны — покрытие не подтверждено",
    declarationNote:
      "Зоны и стоимость — заявление поставщика. Покрытие точки и тариф не подтверждены; доставка не обещана до проверки.",
    catalogNote:
      "В каталоге точка доставки не выбрана: покрытие и стоимость для вашей точки неизвестны. Ниже — только заявление поставщика.",
    reviewNote:
      "Условия доставки в подзаказе не зафиксированы как подтверждённые: это заявление поставщика, а не обещание доставки или тарифа.",
    profileNote:
      "Зоны, дни и окна доставки — заявление поставщика. Это не подтверждение покрытия, тарифа или исполнения.",
    profileDays: "Дни доставки (заявление поставщика)",
    profileWindows: "Окна доставки (заявление поставщика)",
    locationUnknown:
      "Точка доставки не выбрана: зона и стоимость доставки неизвестны, отправка заблокирована.",
    blockedUnknownZone:
      "Зона доставки не подтверждена — такие группы остаются в корзине и не отправляются.",
    blockedNotCovered:
      "Поставщик не доставляет в выбранную зону — такие группы остаются в корзине и не отправляются.",
  },
  basket: {
    heading: "Корзина (разбивается по поставщикам)",
    title: "Ваша корзина",
    lead: "Точка получения и условия каждой группы — до отправки.",
    continueShopping: "Продолжить покупки",
    goodsLabel: "Товары",
    groupBySupplierIntro:
      "Корзина объединяет позиции для удобства, но перед отправкой делится на независимые подзаказы по поставщикам.",
    noDeliveryKnown: "Итог указан без доставки: стоимость доставки не известна.",
    notOneBill: "Это не единый счёт: каждый поставщик — отдельный подзаказ.",
    blockers: "Проблемы, мешающие отправке",
    blockerQuantityNotPositive: "Количество должно быть целым положительным числом.",
    blockerBelowMoq: "Минимальный заказ по позиции: {moq}.",
    blockerStepMultiple: "Количество должно быть кратно шагу {step}.",
    blockerArchived: "Позиция больше не продаётся.",
    blockerPriceUnknown: "Цена не указана.",
    blockerPriceStale:
      "Цена устарела и требует подтверждения: последняя известная {price}.",
    blockerPriceChanged:
      "Цена изменилась с момента добавления — подтвердите актуальную цену.",
    blockerAvailabilityUnknown: "Наличие не указано и не считается подтверждённым.",
    blockerAvailabilityStale: "Сведения о наличии устарели; наличие нужно уточнить.",
    blockerAvailabilityFreshnessUnknown:
      "Свежесть сведений о наличии не удалось проверить.",
    blockerAvailabilityNotInStock:
      "Доступность «{availability}» не подтверждает достаточное количество; требуется уточнение.",
    blockerMinimumNotMet: "Не достигнут минимум поставщика: не хватает {amount}.",
    blockerZoneNotCovered: "Поставщик не доставляет в выбранную зону ({zone}).",
    blockerZoneUnknown: "Зона доставки не подтверждена поставщиком — нужно уточнить.",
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
      "Проверьте позиции и выбранную точку. Пока поставщик не подтвердил зону доставки, его группа остаётся в корзине. Неизвестная стоимость доставки отправку не блокирует: она уточняется у поставщика и не считается нулевой.",
    consentLabel: "Я проверил товары, количество и условия по группам",
    summaryHeading: "Состав закупки",
    positions: "Позиций",
    goods: "Товары",
    delivery: "Доставка",
    deliveryUnknown: "Уточняется у поставщика",
    deliveryUnknownNote:
      "Стоимость доставки уточняется у поставщика. Это не ноль и не блокирует отправку.",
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
    heldInBasket: "Остаются в корзине",
    openCatalog: "Открыть каталог",
  },
  offerDetail: {
    backToCatalog: "Назад в каталог",
    availabilityNote: "Наличие: отдельное наблюдение",
    addDisabledUnknownPrice:
      "Цена по запросу. Уточните условия у поставщика — добавление недоступно.",
    aboutTitle: "О предложении",
    aboutBody:
      "Описание товара длительного хранения. Условия хранения и документы качества не подтверждены: характеристики здесь не публикуются.",
    priceUnknown: "Цена по запросу",
    perPack: "за упаковку",
    updatedPrice: "Цена обновлена",
    updatedAvailability: "Наличие обновлено",
    freeThreshold: "Порог бесплатной доставки",
    notDefined: "Не определён",
    notFound: "Предложение не найдено или снято с продажи.",
  },
  documents: {
    title: "Документы",
    lead: "Только документы, относящиеся к вашей организации.",
    emptyTitle: "Документов пока нет",
    emptyBody:
      "Счета, накладные и реальные файлы не создаются. Завершённая приёмка сама по себе не создаёт документ.",
    toOrders: "К закупкам",
    futureNote:
      "Будущий документ должен показывать тип, номер, дату, сторону и закупку. Пока нет подтверждённого файла, не показывать «Скачать».",
  },
  lists: {
    eyebrow: "Списки",
    title: "Ваши списки закупок",
    lead: "Сохраните привычный состав. При добавлении цены и наличие проверяются заново.",
    newList: "Новый список",
    newListUnavailable:
      "Создание списков станет доступно через серверный контракт. Здесь действие неактивно.",
    empty: "Списков закупок нет.",
    emptyPositions: "Список пуст.",
    addWithRecheck: "Добавить с перепроверкой",
    cardNote: "Список не фиксирует цену и остаток.",
    note: "Списки — черновые наборы для планирования, а не заказы. Ничего не отправляется.",
    permission: "Эта роль не может менять корзину.",
    addedPrefix: "Добавлено позиций:",
    notAddedPrefix: "Не добавлено:",
    recheckNote: "Цены и наличие перепроверяются в корзине.",
    itemsCaption: "Состав списка",
    positionUnavailable: "Позиция недоступна — удалена из каталога.",
  },
  notifications: {
    eyebrow: "Локальные события",
    title: "Уведомления",
    lead: "Только локальные события. Внешние сообщения не отправляются.",
    markAll: "Отметить прочитанными",
    empty: "Уведомлений нет.",
    read: "прочитано",
    readAction: "Прочитано",
    channel: "канал",
    notice: "Наличие уведомления не означает подтверждение, оплату или доставку.",
    unavailable: "Email, SMS, push и мессенджеры не подключены.",
    readStateNote: "Отметка «прочитано» не является решением по закупке.",
  },
  settings: {
    eyebrow: "Организация",
    title: "Организация и точки",
    lead: "Общие данные заведения и явно выбранные точки получения.",
    tabsLabel: "Разделы организации",
    tabOrg: "Организация и точки",
    tabTeam: "Команда и доступ",
    tabDocuments: "Документы",
    orgHeading: "Данные организации",
    nameLabel: "Название",
    cityLabel: "Город",
    typeLabel: "Тип заведения",
    requisitesLabel: "Реквизиты",
    requisitesValue: "Не заполняются",
    requisitesHint: "Реальные налоговые и банковские данные не собираем.",
    notStated: "Не указано",
    save: "Сохранить",
    saveUnavailable:
      "Редактирование профиля здесь недоступно: изменение станет возможным только через серверный контракт.",
    locationsHeading: "Точки получения",
    addLocation: "Добавить",
    addLocationUnavailable:
      "Добавление точек недоступно: изменение станет возможным через серверный контракт.",
    locationsEmpty: "Точек получения нет.",
    selected: "Выбрана для текущей закупки",
    choose: "Выбрать",
    chooseLabel: "Выбрать точку",
    locationNote: "Смена точки перепроверяет покрытие всех групп в корзине.",
    exactLocationNote:
      "Точка не выбирается автоматически: выберите её явно для текущей закупки.",
    readOnly: "Эта роль не может менять точку доставки (только просмотр).",
    buyerOnly: "Настройки организации доступны в кабинете покупателя.",
    selectedStatus:
      "Точка выбрана. Откройте корзину, чтобы увидеть покрытие и условия доставки.",
  },
  team: {
    title: "Команда и доступ",
    lead: "Роли задают доступ. Переключатель макета не выдаёт полномочий.",
    notice:
      "Владелец может управлять участниками; закупщик — закупать, приёмщик — фиксировать приёмку, наблюдатель — только смотреть.",
    caption: "Участники организации",
    colMember: "Участник",
    colRole: "Роль",
    colStatus: "Состояние",
    colAction: "Действие",
    you: "Вы · ваш профиль",
    active: "Активен",
    lastOwner: "Последний владелец защищён",
    changeRole: "Изменить роль",
    invite: "Пригласить участника",
    inviteNote:
      "В локальном продукте приглашение — ручная ссылка; email не отправляется, действие недоступно.",
    unavailableNote:
      "Роли и приглашения меняются только серверным контрактом; здесь действия неактивны.",
    nonOwner:
      "Управление участниками доступно владельцу организации. Здесь только просмотр.",
    empty: "Участников не найдено.",
    buyerOnly: "Команда доступна в кабинете покупателя.",
  },
  mobileNav: {
    more: "Ещё",
    sheetLabel: "Остальные разделы",
    close: "Закрыть",
    ariaLabel: "Разделы покупателя",
  },
  receiving: {
    title: "Приёмка и расхождения",
    note: "Локальная фиксация наблюдения. Это не возврат, не оплата и не юридический акт приёмки; реальные данные не собираются.",
    noLines: "Нет подтверждённых позиций: фиксировать приёмку нечего.",
    readOnly: "Ваша роль не может фиксировать приёмку (только просмотр).",
    wrongStage: "Фиксация приёмки доступна только на этапе «Приёмка».",
    recorded: "Приёмка записана локально.",
    historyLabel: "Записи приёмки (только добавление)",
    correctionNote:
      "Записи не переписываются: исправление добавляется новой записью с причиной.",
    evidenceNote:
      "Доказательства не прикрепляются: сохраняются только количества и коды расхождений.",
    noRefundNote:
      "Фиксация не создаёт возврат, счёт, спор, выплату или подтверждение заказа. Сроки и процедура претензий не выбраны.",
    submit: "Записать приёмку",
    recordedBy: "Кто записал",
    expected: "Ожидалось",
    received: "Получено",
    reasonsLegend: "Отмеченные расхождения",
    accepted: "принято (наблюдение)",
    missing: "недостача",
    mismatch: "несоответствие количества",
    noReasons: "расхождения не отмечены",
  },
  procurement: {
    heading: "Закупки",
    title: "Ваши закупки",
    lead: "История, согласование и приёмка — без потерянных изменений.",
    newProcurement: "Новая закупка",
    parentLabel: "Родительская закупка",
    subordersLabel: "Подзаказы по поставщикам",
    groupLabel: "Группа",
    open: "Открыть",
    reorder: "Повторить закупку",
    timeline: "История статусов",
    confirmedVersion: "Подтверждённая версия",
    proposalWasBecame: "Было / Стало",
    accept: "Принять изменение",
    reject: "Отклонить изменение",
    decisionRecorded: "Решение записано",
    statsLabel: "Сводка по закупкам",
    statsDecision: "Нужно ваше решение",
    statsDecisionHint: "Новая редакция условий",
    statsActive: "В работе",
    statsActiveHint: "Группы поставщиков",
    statsDone: "Завершены",
    statsDoneHint: "Не реальные поставки",
    tabsLabel: "Фильтр закупок",
    tabAll: "Все закупки",
    tabDecision: "Требуют решения",
    tabReceiving: "Приёмка",
    colSupplier: "Состав",
    colState: "Состояние",
    colGoods: "Товары без доставки",
    colAction: "Действие",
    goodsUnknown: "Не определено",
    goodsTotalLabel: "Товары по группам",
    proposedGoods: "Предложено поставщиком, не применено",
    noneInFilter: "В этом фильтре закупок нет.",
    summaryNotOneBill: "Суммы по группам не являются единым счётом.",
    detailEyebrow: "Закупки / детали",
    summaryHeading: "Сводка",
    summaryDelivery: "Доставка",
    summaryNotDefined: "Не определена",
    events: "События",
    revisionBefore: "Текущая редакция",
    revisionAfter: "Предложено · редакция",
    revisionFuture: "Что будет дальше",
    revisionConsent:
      "Согласие относится только к этой редакции. Если условия изменятся снова, потребуется новое решение. Молчание не означает согласие.",
    revisionDifference: "Разница",
    cancelBranch: "Отменить этот подзаказ",
    cancelBranchNote:
      "Отмена затрагивает только этот подзаказ. Соседние подзаказы поставщиков не меняются; это не отмена всей закупки.",
    readOnlyNote: "Эта роль в режиме просмотра. Действия по закупке недоступны.",
    parentNotice:
      "Это не единый договор, счёт или доставка. Одна родительская закупка содержит независимые подзаказы.",
  },
  supplier: {
    heading: "Кабинет поставщика",
    myOffers: "Мои предложения",
    incomingSuborders: "Входящие подзаказы",
    respond: "Ответить",
    proposeChange: "Предложить изменение",
    confirmNoChange: "Подтвердить без изменений",
    updatePrice: "Обновить цену",
    updateAvailability: "Обновить наличие",
    importCsv: "Импорт CSV (локально)",
    draftStorefront: "Витрина: черновик, не публикуется",
    navOverview: "Обзор",
    navOrders: "Заявки",
    navCatalog: "Мой каталог",
    navImport: "Импорт",
    navConditions: "Условия и зоны",
    navProfile: "Профиль",
    mobileSheet: "Разделы поставщика",
    mobileAria: "Разделы поставщика",
  },
  operator: {
    heading: "Кабинет оператора",
    readonlyNotice:
      "Оператор видит только доступные данные и не может менять условия заказа.",
    queue: "Очередь поставщиков",
  },
  admin: {
    navOverview: "Обзор",
    navOrganizations: "Организации",
    navCatalog: "Каталог",
    navRequests: "Заявки",
    navCases: "Обращения",
    navNotifications: "Уведомления",
    navAudit: "Журнал",
    navGates: "Допуски",
    navHealth: "Наблюдаемость",
    mobileSheet: "Разделы администратора",
    mobileAria: "Разделы администратора",
  },
  statuses: {
    fulfillment: "Исполнение",
    agreement: "Согласование",
    payment: "Оплата",
  },
  statusLabels: {
    suborder: {
      draft: "Черновик",
      submitted: "Отправлено",
      awaiting_supplier: "Ожидает ответа поставщика",
      change_proposed: "Поставщик предложил изменение",
      awaiting_buyer_decision: "Ожидает решения покупателя",
      confirmed: "Подтверждено",
      partially_confirmed: "Подтверждено частично",
      rejected: "Отклонено",
      expired: "Истекло",
      cancelled: "Отменено",
    },
    fulfillment: {
      not_started: "Не начато",
      packing: "Сборка",
      ready_for_handover: "Готово к передаче",
      shipped: "Отгружено поставщиком",
      delivered: "Доставлено",
      receiving: "Приёмка",
      completed: "Завершено",
    },
    payment: {
      not_processed: "Платёж не обрабатывается",
      not_applicable_demo: "Платёж не выполняется",
    },
  },
  format: {
    availability: {
      inStock: "В наличии",
      lowStock: "Мало",
      outOfStock: "Нет в наличии",
      onRequest: "Под заказ",
    },
    availabilityUnknown: "наличие не указано",
    units: { kg: "кг", l: "л", piece: "шт." },
    justNow: "только что",
    hoursAgoSuffix: "ч назад",
    daysAgoSuffix: "дн. назад",
  },
  landing: {
    authLabel: "Вход",
    loginClient: "Войти как клиент",
    loginSupplier: "Войти как поставщик",
    heroEyebrow: "Закупки для кафе, ресторанов и отелей",
    heroTitle: "Хорошая кухня начинается ",
    heroTitleAccent: "с закупки.",
    heroLead:
      "Соберите всё нужное в одном месте. Сравните фасовки, согласуйте условия и возвращайтесь к любимым закупкам.",
    ctaCatalog: "Перейти в каталог",
    ctaHowItWorks: "Как это работает",
    heroNote: "Заявка — запрос условий, а не заказ.",
    floatBasketTitle: "Закупка на неделю",
    floatBasketSubtitle: "Список для вашей кухни",
    floatBasketRows: [
      { label: "Бакалея", note: "02 позиции" },
      { label: "Кофе и напитки", note: "01 позиция" },
    ],
    floatBasketFooter: "Условия по каждому поставщику",
    floatChangesTitle: "Изменения — по согласию",
    floatChangesBody: "Вы видите, что и почему меняется",
    highlights: [
      {
        title: "Фасовка без сюрпризов",
        body: "Цена за упаковку и за кг / л — отдельно",
      },
      {
        title: "Условия до отправки",
        body: "Минимумы и доставка по каждой группе",
      },
      {
        title: "Повторить, а не собрать заново",
        body: "С новой проверкой цен и наличия",
      },
    ],
    categoriesEyebrow: "То, что нужно вашему делу",
    categoriesTitle: "От кухни до зала",
    categoriesIntro:
      "Начнём с товаров длительного хранения. Категории ниже показывают ассортимент.",
    categoryNames: ["Бакалея", "Кофе и напитки", "Масла и соусы", "Для зала"],
    categoryNotes: [
      "Крупы, сахар, мука и специи",
      "Для мягкого и насыщенного вкуса",
      "Для заправок и подачи блюд",
      "Всё для сервиса и гостя",
    ],
    stepsTitle: "Меньше рутины. Больше времени для гостей.",
    stepsIntro: "Один интерфейс для закупки. Прозрачные условия каждого поставщика.",
    steps: [
      {
        title: "Соберите закупку",
        body: "Найдите товары, сравните упаковки и выберите точку получения.",
      },
      {
        title: "Проверьте условия",
        body: "У каждой группы свои минимумы, наличие и условия доставки. Неизвестное не считаем нулём.",
      },
      {
        title: "Согласуйте и повторите",
        body: "Любое изменение требует вашего решения. Удачная закупка сохраняется в список.",
      },
    ],
    supplierCtaEyebrow: "Растите вместе с заведением",
    supplierCtaTitle: "Вы поставляете. Мы помогаем организовать.",
    supplierCtaBody:
      "Загружайте каталог, условия и обрабатывайте заявки в своём кабинете. Публикация — только после проверки профиля. Регистрация не означает одобрения.",
    supplierCtaAction: "Для поставщиков",
  },
  forSuppliers: {
    heroEyebrow: "Для поставщиков HoReCa",
    heroTitle: "Ваш продукт. Новые партнёры. ",
    heroTitleAccent: "Понятный процесс.",
    heroLead:
      "Каталог, заявки и согласование условий — в одном рабочем пространстве. Без потерянных изменений.",
    ctaRegister: "Стать поставщиком",
    ctaCabinet: "Посмотреть кабинет",
    heroNote: "Заявка — запрос условий, а не заказ.",
    floatRequestsTitle: "Заявки в одном месте",
    floatRequestsSubtitle: "Свои подзаказы — без переписки",
    floatRequestRows: [
      { label: "Каталог", note: "публикация после проверки" },
      { label: "Согласование", note: "версии и причины" },
    ],
    floatRequestsFooter: "Каждая заявка видна отдельно",
    floatChangesTitle: "Изменения — по согласию",
    floatChangesBody: "Покупатель решает по точной версии",
    valuesEyebrow: "Каталог · заявки · редакции",
    valuesTitle: "Что получает поставщик",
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
      "Модератор примет решение в своей очереди; это внутренний статус, а не сертификация.",
      "Подготовьте предложения и опубликуйте их через разрешённый серверный контракт.",
      "Отвечайте на свои suborders; срок ответа информационный, молчание не меняет условия.",
    ],
    limitsTitle: "Ограничения",
    limits: [
      "Регистрация не означает одобрения: публикация доступна только после модерации.",
      "Оплата, счета, возвраты и реальная доставка в этом среде не выполняются.",
    ],
    ctaEyebrow: "Работа без лишнего шума",
    ctaTitle: "Важная заявка не потеряется в переписке.",
    ctaBody:
      "Загрузите каталог, укажите условия и обрабатывайте заявки в своём кабинете. Публикация — после проверки профиля.",
    ctaAction: "Открыть кабинет",
  },
  about: {
    eyebrow: "Сначала ясность",
    title: "Закупки — рабочий процесс. ",
    titleAccent: "Не набор обещаний.",
    lead: "Aspazo помогает собрать потребность заведения, сравнить предложения и явно согласовать изменения.",
    faqTitle: "Частые вопросы",
    faq: [
      {
        q: "Кто продаёт и кто поставляет?",
        a: "В рабочем потоке единая заявка платформе распределяется между поставщиками. Источник товара и условия каждой группы остаются видимыми; продавец и условия подтверждаются до оформления заказа.",
      },
      {
        q: "Можно ли оплатить или заказать доставку?",
        a: "Оплата и доставка в сервисе пока не подключены. Неизвестная стоимость не показывается как нулевая.",
      },
      {
        q: "Что происходит, если меняется цена?",
        a: "Покупатель видит прежние и новые значения, причину и номер редакции. Ни молчание, ни истечение времени не означают согласие.",
      },
      {
        q: "Какие товары доступны?",
        a: "Показаны товары длительного хранения. Категории с холодовой цепью не обещаются.",
      },
      {
        q: "Как обрабатываются данные?",
        a: "Сервис не отправляет и не сохраняет данные. Не вводите личные данные. Правила обработки данных и договоры подготавливаются отдельно; их отсутствие блокирует реальную регистрацию.",
      },
      {
        q: "Насколько надёжны проверки?",
        a: "Проверки покрывают интерфейс и сценарии в изолированной среде на тестовых данных. Внешние сервисы не подключены и не проверены.",
      },
      {
        q: "Даёт ли выбор роли доступ?",
        a: "Выбор «Я покупатель / Я поставщик» — только подсказка интерфейса для следующего шага. Права определяются членством в организации и проверяются на границе данных, а не в интерфейсе.",
      },
    ],
  },
  accountIntent: {
    legend: "Кто вы?",
    buyer: "Я клиент (покупатель)",
    buyerHint: "Закупаю для своего заведения",
    supplier: "Я поставщик",
    supplierHint: "Размещаю каталог и обрабатываю заявки",
    note: "Нужно только для подсказки следующего шага. Значение не передаётся на сервер и не меняет права: тип и роль появятся после создания организации и членства.",
    uiOnlyNote: "Этот выбор не является серверной авторизацией.",
    nextStepTitle: "Следующий шаг",
    buyerNextStep:
      "После входа создайте организацию покупателя, добавьте точку доставки и соберите корзину. Запрос закупки останется запросом, а не заказом.",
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
  shell: {
    roleBuyer: "КАБИНЕТ ПОКУПАТЕЛЯ",
    roleSupplier: "КАБИНЕТ ПОСТАВЩИКА",
    roleOperator: "КАБИНЕТ ОПЕРАТОРА",
    primaryNav: "Основная навигация",
    menu: "Меню",
    demoSpace: "рабочее пространство",
    notifications: "Уведомления",
    notificationsUnreadPrefix: "Уведомления, непрочитанных:",
    helpTitle: "Всё под рукой",
    helpBody: "Условия, статусы и изменения — в одном месте.",
    about: "О проекте",
    sidebarFootLine1: "Закупки заведений",
    sidebarFootLine2: "в одном месте.",
    footerConcept: "Закупки, заявки и согласование условий.",
    notFound: "Страница не найдена.",
    personaLabel: "Выбор роли",
    personaRoleLabel: "Роль:",
    locationNotChosen: "Точка не выбрана",
    initialsFallback: "Д",
    languageLabel: "Язык интерфейса",
    languageRu: "Русский",
    languageKk: "Қазақша",
    languageEn: "English",
    brandTaglineFirst: "закупки",
    brandTaglineSecond: "для кухни",
  },
  publicChrome: {
    catalog: "Каталог",
    suppliers: "Поставщикам",
    howItWorks: "Как это работает",
    login: "Войти",
    startBuying: "Начать закупку",
    footerNote: "B2B-закупки для заведений Казахстана.",
    about: "О проекте",
    rulesPrivacy: "Правила и конфиденциальность",
    country: "Казахстан",
  },
  adminGate: {
    eyebrow: "Администратор",
    title: "Панель платформы",
    description: "Доступ выдаётся только доверенной серверной ролью модератора.",
    notice:
      "Админ-зона требует доверенного доступа оператора платформы. Чужие организации здесь не показываются.",
    queueHint: "Очередь оператора можно открыть отдельно.",
    openQueue: "Открыть очередь оператора",
    about: "О проекте",
  },
  seo: {
    siteName: SITE_NAME,
    home: publicRouteCopy("/"),
    about: publicRouteCopy("/about"),
    forSuppliers: publicRouteCopy("/for-suppliers"),
  },
  buyerScreens: buyerRu,
  supplierScreens: supplierRu,
  adminScreens: adminRu,
};

export const MESSAGES: Record<Locale, Messages> = {
  ru,
  kk: {
    ...kkBase,
    buyerScreens: buyerKk,
    supplierScreens: supplierKk,
    adminScreens: adminKk,
  },
  en: {
    ...enBase,
    buyerScreens: buyerEn,
    supplierScreens: supplierEn,
    adminScreens: adminEn,
  },
};

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}

export function defaultLocale(): Locale {
  const env = import.meta.env.VITE_DEFAULT_LOCALE;
  return env === "kk" || env === "en" ? env : "ru";
}
