/**
 * BUY-SCREENS-01: mobile buyer bottom bar per the design handoff.
 *
 * Mobile keeps Каталог / Корзина / Закупки + an "Ещё" sheet with the remaining
 * sections — the sheet lists them instead of hiding Списки/Документы/Уведомления
 * behind an unrelated screen. Desktop hides the bar; the header nav remains
 * the full navigation there. Pure navigation, no permissions implied.
 */
import { useRef, useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useApp } from "@/app/store";

export function BuyerMobileNav(): ReactNode {
  const { messages } = useApp();
  const m = messages.mobileNav;
  const [open, setOpen] = useState(false);
  const moreButton = useRef<HTMLButtonElement | null>(null);
  const firstSheetLink = useRef<HTMLAnchorElement | null>(null);

  function openSheet(): void {
    setOpen(true);
    firstSheetLink.current?.focus();
  }

  function closeSheet(focusBack = true): void {
    setOpen(false);
    if (focusBack) moreButton.current?.focus();
  }

  return (
    <>
      {open ? (
        <div
          className="bottom-sheet-backdrop"
          onClick={() => closeSheet()}
          aria-hidden="true"
        />
      ) : null}
      {open ? (
        <div
          id="buyer-more-sheet"
          className="bottom-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={m.sheetLabel}
          onKeyDown={(e) => {
            if (e.key === "Escape") closeSheet();
          }}
        >
          <div className="bottom-sheet-header">
            <h2 className="card-title">{m.sheetLabel}</h2>
            <button type="button" className="btn btn-ghost" onClick={() => closeSheet()}>
              {m.close}
            </button>
          </div>
          <nav className="bottom-sheet-links" aria-label={m.sheetLabel}>
            <NavLink to="/lists" onClick={() => setOpen(false)} ref={firstSheetLink}>
              {messages.nav.lists}
            </NavLink>
            <NavLink to="/documents" onClick={() => setOpen(false)}>
              {messages.nav.documents}
            </NavLink>
            <NavLink to="/notifications" onClick={() => setOpen(false)}>
              {messages.nav.notifications}
            </NavLink>
          </nav>
        </div>
      ) : null}
      <nav className="bottom-nav" aria-label={m.ariaLabel}>
        <NavLink to="/catalog">
          <span aria-hidden="true">▤</span>
          {messages.nav.catalog}
        </NavLink>
        <NavLink to="/basket">
          <span aria-hidden="true">🗑</span>
          {messages.nav.basket}
        </NavLink>
        <NavLink to="/procurement">
          <span aria-hidden="true">→</span>
          {messages.nav.procurement}
        </NavLink>
        <button
          type="button"
          ref={moreButton}
          aria-expanded={open}
          aria-controls="buyer-more-sheet"
          onClick={() => (open ? closeSheet() : openSheet())}
        >
          <span aria-hidden="true">⋯</span>
          {m.more}
        </button>
      </nav>
    </>
  );
}
