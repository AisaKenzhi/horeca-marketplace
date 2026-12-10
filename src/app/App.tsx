import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, NavLink, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useApp } from "@/app/store";
import { BrandMark } from "@/components/BrandMark";
import { Button, ButtonLink, Notice, PageHeader } from "@/components/primitives";
import { Icon, type IconName } from "@/components/icons";
import { BuyerCatalog } from "@/features/buyer/BuyerCatalog";
import { BuyerBasket } from "@/features/buyer/BuyerBasket";
import { BuyerLists } from "@/features/buyer/BuyerLists";
import { BuyerProcurement } from "@/features/buyer/BuyerProcurement";
import { BuyerProcurementDetail } from "@/features/buyer/BuyerProcurementDetail";
import { SupplierOverview } from "@/features/supplier/SupplierOverview";
import { SupplierOrders } from "@/features/supplier/SupplierOrders";
import { SupplierOrderDetail } from "@/features/supplier/SupplierOrderDetail";
import { SupplierFulfillment } from "@/features/supplier/SupplierFulfillment";
import { SupplierCatalog } from "@/features/supplier/SupplierCatalog";
import { SupplierOfferEdit } from "@/features/supplier/SupplierOfferEdit";
import { SupplierImport } from "@/features/supplier/SupplierImport";
import { SupplierConditions } from "@/features/supplier/SupplierConditions";
import { SupplierProfilePage } from "@/features/supplier/SupplierProfilePage";
import { SupplierMobileNav } from "@/features/supplier/SupplierMobileNav";
import { AdminMobileNav } from "@/features/admin/AdminMobileNav";
import { OperatorCockpit } from "@/features/operator/OperatorCockpit";
import { AuditPage } from "@/features/operator/AuditPage";
import { NotificationsPage } from "@/features/buyer/NotificationsPage";
import { BuyerOfferDetail } from "@/features/buyer/BuyerOfferDetail";
import { BasketReview } from "@/features/buyer/BasketReview";
import { DocumentsPage } from "@/features/buyer/DocumentsPage";
import { BuyerSettings } from "@/features/buyer/BuyerSettings";
import { BuyerTeam } from "@/features/buyer/BuyerTeam";
import { BuyerMobileNav } from "@/features/buyer/BuyerMobileNav";
import { Landing } from "@/features/landing/Landing";
import { AboutPage } from "@/features/landing/AboutPage";
import { ForSuppliers } from "@/features/landing/ForSuppliers";
import { getSupabaseClient } from "@/data/supabase/client";
import { PersonaSwitcher } from "@/features/session/PersonaSwitcher";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { isBuyerSide, isPlatformSide, isSupplierSide } from "@/domain/authorization";
import type { Membership } from "@/domain/entities";
import type { Messages } from "@/app/i18n";
import { MESSAGES } from "@/app/i18n";
import { DEMO_TOOLS_ENABLED } from "@/app/demoTools";
import { SeoManager } from "@/app/SeoManager";

const AccountWorkspace = lazy(async () => {
  const module = await import("@/features/account/AccountWorkspace");
  return { default: module.AccountWorkspace };
});

const AdminWorkspace = lazy(async () => {
  const module = await import("@/features/admin/AdminWorkspace");
  return { default: module.AdminWorkspace };
});

function Brand({ compact = false }: { compact?: boolean }): ReactNode {
  const { messages } = useApp();

  return (
    <Link to="/" className="brand">
      <span className="brand-mark" aria-hidden="true">
        <BrandMark />
      </span>
      <span className="brand-lockup">
        <span className="brand-name">
          aspazo<span className="brand-dot">.</span>
        </span>
        {compact ? null : (
          <small className="brand-tagline">
            {messages.shell.brandTaglineFirst}
            <br />
            {messages.shell.brandTaglineSecond}
          </small>
        )}
      </span>
    </Link>
  );
}

/* --- public site ---------------------------------------------------------- */

function PublicLayout(): ReactNode {
  const { config, messages } = useApp();
  const chrome = messages.publicChrome;

  return (
    <div className="public-shell">
      <a className="skip-link" href="#main">
        {messages.a11y.skipToContent}
      </a>
      <header className="public-header">
        <div className="public-nav">
          <Brand />
          <nav
            id="primary-nav"
            className="public-links"
            aria-label={messages.shell.primaryNav}
          >
            <NavLink to="/catalog" className="navlink">
              {chrome.catalog}
            </NavLink>
            <NavLink to="/for-suppliers" className="navlink">
              {chrome.suppliers}
            </NavLink>
            <NavLink to="/about" className="navlink">
              {chrome.howItWorks}
            </NavLink>
            <LocaleSwitcher />
            <Link to="/account" className="btn btn-ghost">
              {chrome.login}
            </Link>
            <Link to="/catalog" className="btn btn-primary">
              {chrome.startBuying}
            </Link>
          </nav>
        </div>
        {DEMO_TOOLS_ENABLED ? (
          <div className="public-demo-bar">
            <PersonaSwitcher />
          </div>
        ) : null}
      </header>

      <main id="main" className="public-main">
        <Outlet />
      </main>

      <footer className="public-footer">
        <p>{chrome.footerNote}</p>
        <div className="public-footer-links">
          <Link to="/about">{chrome.about}</Link>
          <Link to="/for-suppliers">{chrome.suppliers}</Link>
          <Link to="/about">{chrome.rulesPrivacy}</Link>
          <span>
            {chrome.country} · {config.locale.toUpperCase()}
          </span>
        </div>
      </footer>
    </div>
  );
}

/* --- workspace shell ------------------------------------------------------ */

interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly icon: IconName;
  readonly end?: boolean;
  readonly count?: number;
}

function roleLabel(membership: Membership, messages: Messages): string {
  if (isSupplierSide(membership)) return messages.shell.roleSupplier;
  if (isPlatformSide(membership)) return messages.shell.roleOperator;
  return messages.shell.roleBuyer;
}

function initials(displayName: string, fallback: string): string {
  const parts = displayName
    .split(/[\s—–-]+/)
    .filter((part) => part.length > 0 && /^[A-Za-zА-Яа-яЁё]/.test(part));
  return (parts[0]?.[0] ?? fallback) + (parts[1]?.[0] ?? "").toUpperCase();
}

function AppShell(): ReactNode {
  const { membership, messages, repo, session, state } = useApp();
  const [navOpen, setNavOpen] = useState(false);
  const [isMobileNav, setIsMobileNav] = useState(false);
  const sidebar = useRef<HTMLElement | null>(null);

  // Track the drawer breakpoint so the same <aside> can be a permanent desktop
  // sidebar and a modal drawer on mobile without keeping modal semantics when
  // the viewport widens while it is open.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(max-width: 780px)");
    const sync = (): void => setIsMobileNav(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // The mobile sidebar is a modal drawer: move focus inside it, keep Tab
  // inside, close on Escape and return focus to the trigger. The desktop
  // sidebar is permanent and must stay non-modal.
  useEffect(() => {
    if (!navOpen || !isMobileNav) return;
    const drawer = sidebar.current;
    if (!drawer) return;

    const focusables = (): HTMLElement[] =>
      [...drawer.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")].filter(
        (element) => element.offsetParent !== null,
      );

    focusables()[0]?.focus();

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        setNavOpen(false);
        document.querySelector<HTMLButtonElement>(".workspace-menu")?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [navOpen, isMobileNav]);

  const basket = isBuyerSide(membership) ? repo.getBasketForOrg(session) : null;
  const basketCount = basket?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
  const buyerLocation = isBuyerSide(membership) ? repo.getBasketLocation(session) : null;
  const organization = state.organizations.find((org) => org.id === membership.orgId);
  const unread = state.notifications.filter(
    (item) => item.audienceUserId === membership.userId && !item.read,
  ).length;

  const items = useMemo<readonly NavItem[]>(() => {
    if (isSupplierSide(membership)) {
      return [
        {
          to: "/supplier",
          label: messages.supplier.navOverview,
          icon: "grid",
          end: true,
        },
        {
          to: "/supplier/orders",
          label: messages.supplier.navOrders,
          icon: "orders",
        },
        {
          to: "/supplier/catalog",
          label: messages.supplier.navCatalog,
          icon: "lists",
        },
        {
          to: "/supplier/import",
          label: messages.supplier.navImport,
          icon: "documents",
        },
        {
          to: "/supplier/conditions",
          label: messages.supplier.navConditions,
          icon: "pin",
        },
        {
          to: "/supplier/profile",
          label: messages.supplier.navProfile,
          icon: "user",
        },
      ];
    }
    if (isPlatformSide(membership)) {
      const admin = messages.admin;
      return [
        { to: "/admin", label: admin.navOverview, icon: "grid", end: true },
        {
          to: "/admin/organizations",
          label: admin.navOrganizations,
          icon: "user",
        },
        { to: "/admin/catalog", label: admin.navCatalog, icon: "lists" },
        { to: "/admin/requests", label: admin.navRequests, icon: "orders" },
        { to: "/admin/cases", label: admin.navCases, icon: "documents" },
        {
          to: "/admin/notifications",
          label: admin.navNotifications,
          icon: "bell",
        },
        { to: "/operator/audit", label: admin.navAudit, icon: "clock" },
        { to: "/admin/gates", label: admin.navGates, icon: "shield" },
        { to: "/admin/health", label: admin.navHealth, icon: "refresh" },
      ];
    }
    return [
      { to: "/catalog", label: messages.nav.catalog, icon: "grid" },
      { to: "/basket", label: messages.nav.basket, icon: "basket", count: basketCount },
      { to: "/procurement", label: messages.nav.procurement, icon: "orders" },
      { to: "/lists", label: messages.nav.lists, icon: "lists" },
      { to: "/documents", label: messages.nav.documents, icon: "documents" },
      {
        to: "/notifications",
        label: messages.nav.notifications,
        icon: "bell",
        count: unread,
      },
      { to: "/settings", label: messages.nav.organization, icon: "settings" },
    ];
  }, [membership, messages, basketCount, unread]);

  const contextName = isBuyerSide(membership)
    ? (buyerLocation?.name ?? messages.shell.locationNotChosen)
    : (organization?.name ?? membership.displayName);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        {messages.a11y.skipToContent}
      </a>

      {navOpen ? (
        <div
          className="sidebar-backdrop"
          onClick={() => setNavOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        id="workspace-sidebar"
        ref={sidebar}
        className={`sidebar ${navOpen ? "sidebar-open" : ""}`}
        role={navOpen && isMobileNav ? "dialog" : undefined}
        aria-modal={navOpen && isMobileNav ? true : undefined}
        aria-label={roleLabel(membership, messages)}
      >
        {/* UI-POLISH-01: the 218px sidebar cannot fit the two-line tagline,
            so it is omitted instead of being clipped mid-word. */}
        <Brand compact />
        <p className="role-label">{roleLabel(membership, messages)}</p>
        <nav
          id="primary-nav"
          className="sidenav"
          aria-label={messages.shell.primaryNav}
          onClick={() => setNavOpen(false)}
        >
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end ?? false}
              className={({ isActive }) => `sideitem ${isActive ? "active" : ""}`}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.count && item.count > 0 ? (
                <span className="count" aria-label={`${item.count}`}>
                  {item.count}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-box">
            <strong>{messages.shell.helpTitle}</strong>
            <p>{messages.shell.helpBody}</p>
            <Link to="/about" className="textlink">
              {messages.shell.about}
            </Link>
          </div>
          <p className="sidebar-foot">
            {messages.shell.sidebarFootLine1}
            <br />
            {messages.shell.sidebarFootLine2}
          </p>
        </div>
      </aside>

      <div className="workspace">
        <header className="workspace-header">
          <div className="workspace-context">
            <Button
              variant="ghost"
              className="nav-toggle workspace-menu"
              aria-expanded={navOpen}
              aria-controls="workspace-sidebar"
              onClick={() => setNavOpen((open) => !open)}
            >
              <Icon name="menu" /> {messages.shell.menu}
            </Button>
            <span className="workspace-pin" aria-hidden="true">
              <Icon name="pin" />
            </span>
            <span className="context-name">
              {contextName}
              <small>
                {organization?.name ?? membership.displayName} ·{" "}
                {messages.shell.demoSpace}
              </small>
            </span>
          </div>
          <div className="workspace-actions">
            <Link
              to="/notifications"
              className="iconbtn"
              aria-label={
                unread > 0
                  ? `${messages.shell.notificationsUnreadPrefix} ${unread}`
                  : messages.shell.notifications
              }
            >
              <Icon name="bell" />
              {unread > 0 ? <span className="iconbtn-count">{unread}</span> : null}
            </Link>
            <span className="avatar" title={membership.displayName}>
              {initials(membership.displayName, messages.shell.initialsFallback)}
            </span>
          </div>
          {DEMO_TOOLS_ENABLED ? <PersonaSwitcher /> : null}
          <LocaleSwitcher />
        </header>
        <main id="main" className="workspace-main">
          <Outlet />
        </main>

        {isBuyerSide(membership) ? <BuyerMobileNav /> : null}
        {isSupplierSide(membership) ? <SupplierMobileNav /> : null}
        {isPlatformSide(membership) ? <AdminMobileNav /> : null}

        <footer className="workspace-footer">
          <span>{messages.shell.footerConcept}</span>
          <Link to="/about">{messages.shell.about}</Link>
        </footer>
      </div>
    </div>
  );
}

/* --- routes --------------------------------------------------------------- */

function NotFound(): ReactNode {
  const { messages } = useApp();
  return <Notice tone="warn">{messages.shell.notFound}</Notice>;
}

function BuyerCatalogRoute(): ReactNode {
  return <BuyerCatalog />;
}

export function App(): ReactNode {
  return (
    <>
      <SeoManager />
      <Routes>
        <Route
          path="/account/*"
          element={
            // The account path is Russian-only in this slice. Mark the whole
            // subtree `lang="ru"` so assistive tech never reads Russian account
            // controls with the Kazakh or English document language chosen on
            // the demo.
            <div lang="ru" className="account-lang-scope">
              <Suspense
                fallback={
                  <main className="account-page">
                    <p className="loading">{MESSAGES.ru.common.loading}</p>
                  </main>
                }
              >
                <AccountWorkspace />
              </Suspense>
            </div>
          }
        />

        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/demo" element={<Navigate to="/" replace />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/for-suppliers" element={<ForSuppliers />} />
        </Route>

        <Route element={<AppShell />}>
          <Route path="/catalog" element={<BuyerCatalogRoute />} />
          <Route path="/catalog/:offerId" element={<BuyerOfferDetail />} />
          <Route path="/basket" element={<BuyerBasket />} />
          <Route path="/basket/review" element={<BasketReview />} />
          <Route path="/lists" element={<BuyerLists />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/procurement" element={<BuyerProcurement />} />
          <Route path="/procurement/:id" element={<BuyerProcurementDetail />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<BuyerSettings />} />
          <Route path="/team" element={<BuyerTeam />} />
          <Route path="/supplier" element={<SupplierOverview />} />
          <Route path="/supplier/orders" element={<SupplierOrders />} />
          <Route path="/supplier/orders/:suborderId" element={<SupplierOrderDetail />} />
          <Route
            path="/supplier/orders/:suborderId/fulfillment"
            element={<SupplierFulfillment />}
          />
          <Route path="/supplier/catalog" element={<SupplierCatalog />} />
          <Route path="/supplier/catalog/:offerId" element={<SupplierOfferEdit />} />
          <Route path="/supplier/import" element={<SupplierImport />} />
          <Route path="/supplier/conditions" element={<SupplierConditions />} />
          <Route path="/supplier/profile" element={<SupplierProfilePage />} />
          <Route path="/operator" element={<OperatorCockpit />} />
          <Route path="/operator/audit" element={<AuditPage />} />
          <Route path="/admin/*" element={<AdminGate />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}

function AdminGate(): ReactNode {
  const { messages, session } = useApp();
  const gate = messages.adminGate;
  const client = getSupabaseClient();
  if (!client) {
    return (
      <div className="stack">
        <PageHeader
          eyebrow={gate.eyebrow}
          title={gate.title}
          description={gate.description}
        />
        <Notice tone="warn">
          {gate.notice}
          {DEMO_TOOLS_ENABLED ? ` ${gate.queueHint}` : null}
        </Notice>
        <div className="action-row">
          {DEMO_TOOLS_ENABLED ? (
            <ButtonLink to="/operator" variant="outline">
              {gate.openQueue}
            </ButtonLink>
          ) : null}
          <ButtonLink to="/about" variant="ghost">
            {gate.about}
          </ButtonLink>
        </div>
      </div>
    );
  }
  return (
    <Suspense
      fallback={
        <p className="loading" role="status">
          {messages.common.loading}
        </p>
      }
    >
      <AdminWorkspace client={client} nowIso={session.nowIso} />
    </Suspense>
  );
}
