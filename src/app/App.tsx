import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import { useApp } from "@/app/store";
import { Notice } from "@/components/primitives";
import { BuyerCatalog } from "@/features/buyer/BuyerCatalog";
import { BuyerBasket } from "@/features/buyer/BuyerBasket";
import { BuyerLists } from "@/features/buyer/BuyerLists";
import { BuyerProcurement } from "@/features/buyer/BuyerProcurement";
import { BuyerProcurementDetail } from "@/features/buyer/BuyerProcurementDetail";
import { SupplierCockpit } from "@/features/supplier/SupplierCockpit";
import { OperatorCockpit } from "@/features/operator/OperatorCockpit";
import { AuditPage } from "@/features/operator/AuditPage";
import { NotificationsPage } from "@/features/buyer/NotificationsPage";
import { BuyerOfferDetail } from "@/features/buyer/BuyerOfferDetail";
import { BasketReview } from "@/features/buyer/BasketReview";
import { DocumentsPage } from "@/features/buyer/DocumentsPage";
import { BuyerMobileNav } from "@/features/buyer/BuyerMobileNav";
import { Landing } from "@/features/landing/Landing";
import { AboutPage } from "@/features/landing/AboutPage";
import { ForSuppliers } from "@/features/landing/ForSuppliers";
import { getSupabaseClient } from "@/data/supabase/client";
import { PersonaSwitcher } from "@/features/session/PersonaSwitcher";
import { isBuyerSide, isPlatformSide, isSupplierSide } from "@/domain/authorization";

const AccountWorkspace = lazy(async () => {
  const module = await import("@/features/account/AccountWorkspace");
  return { default: module.AccountWorkspace };
});

const AdminWorkspace = lazy(async () => {
  const module = await import("@/features/admin/AdminWorkspace");
  return { default: module.AdminWorkspace };
});

function BuyerNav({ m }: { m: ReturnType<typeof useApp>["messages"] }): ReactNode {
  return (
    <>
      <NavLink to="/catalog" className="nav-link">
        {m.nav.catalog}
      </NavLink>
      <NavLink to="/basket" className="nav-link">
        {m.nav.basket}
      </NavLink>
      <NavLink to="/procurement" className="nav-link">
        {m.nav.procurement}
      </NavLink>
      <NavLink to="/lists" className="nav-link">
        {m.nav.lists}
      </NavLink>
      <NavLink to="/documents" className="nav-link">
        {m.nav.documents}
      </NavLink>
      <NavLink to="/notifications" className="nav-link">
        {m.nav.notifications}
      </NavLink>
    </>
  );
}

function SupplierNav({ m }: { m: ReturnType<typeof useApp>["messages"] }): ReactNode {
  return (
    <NavLink to="/supplier" className="nav-link">
      {m.nav.supplier}
    </NavLink>
  );
}

function OperatorNav({ m }: { m: ReturnType<typeof useApp>["messages"] }): ReactNode {
  return (
    <>
      <NavLink to="/operator" className="nav-link">
        {m.nav.operator}
      </NavLink>
      <NavLink to="/operator/audit" className="nav-link">
        {m.nav.audit}
      </NavLink>
      <NavLink to="/admin" className="nav-link">
        Админ
      </NavLink>
    </>
  );
}

function DemoApp(): ReactNode {
  const { messages } = useApp();
  const { membership } = useApp();
  const [navOpen, setNavOpen] = useState(false);
  const adminClient = getSupabaseClient();

  const nav = useMemo(() => {
    if (isSupplierSide(membership)) return <SupplierNav m={messages} />;
    if (isPlatformSide(membership)) return <OperatorNav m={messages} />;
    return <BuyerNav m={messages} />;
  }, [membership, messages]);

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        {messages.a11y.skipToContent}
      </a>
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            H
          </span>
          <span className="brand-text">{messages.app.title}</span>
        </div>
        <button
          type="button"
          className="nav-toggle"
          aria-expanded={navOpen}
          aria-controls="primary-nav"
          onClick={() => setNavOpen((v) => !v)}
        >
          Меню
        </button>
        <nav
          id="primary-nav"
          className={`nav ${navOpen ? "nav-open" : ""}`}
          aria-label="Основная навигация"
          onClick={() => setNavOpen(false)}
        >
          <NavLink to="/" className="nav-link" end>
            Главная
          </NavLink>
          <NavLink to="/for-suppliers" className="nav-link">
            Поставщикам
          </NavLink>
          <NavLink to="/about" className="nav-link">
            Как это работает
          </NavLink>
          <NavLink to="/account" className="nav-link">
            Рабочий аккаунт
          </NavLink>
          {nav}
        </nav>
        <PersonaSwitcher />
      </header>

      <main id="main" className="app-main">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/demo" element={<Landing />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/for-suppliers" element={<ForSuppliers />} />
          <Route
            path="/admin"
            element={
              adminClient ? (
                <Suspense
                  fallback={
                    <p className="loading" role="status">
                      Открываем админ-зону…
                    </p>
                  }
                >
                  <AdminWorkspace client={adminClient} />
                </Suspense>
              ) : (
                <Notice tone="warn">
                  Админ-зона доступна только с локальным Supabase-контуром. Демо-данные
                  здесь не показывают чужие организации.
                </Notice>
              )
            }
          />
          <Route path="/catalog" element={<BuyerCatalog />} />
          <Route path="/catalog/:offerId" element={<BuyerOfferDetail />} />
          <Route path="/basket" element={<BuyerBasket />} />
          <Route path="/basket/review" element={<BasketReview />} />
          <Route path="/lists" element={<BuyerLists />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/procurement" element={<BuyerProcurement />} />
          <Route path="/procurement/:id" element={<BuyerProcurementDetail />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/supplier" element={<SupplierCockpit />} />
          <Route path="/operator" element={<OperatorCockpit />} />
          <Route path="/operator/audit" element={<AuditPage />} />
          <Route
            path="*"
            element={<Notice tone="warn">Страница не найдена (демо).</Notice>}
          />
        </Routes>
      </main>

      {isBuyerSide(membership) ? <BuyerMobileNav /> : null}

      <footer className="app-footer">
        <p>HoReCa Marketplace · Beta. Подробности — на странице «О проекте».</p>
        {isBuyerSide(membership) ? null : null}
      </footer>
    </div>
  );
}

export function App(): ReactNode {
  return (
    <Routes>
      <Route
        path="/account/*"
        element={
          <Suspense
            fallback={
              <main className="account-page">
                <p className="loading">Открываем рабочий контур…</p>
              </main>
            }
          >
            <AccountWorkspace />
          </Suspense>
        }
      />
      <Route path="*" element={<DemoApp />} />
    </Routes>
  );
}
