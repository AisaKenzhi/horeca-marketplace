/**
 * BUY-SCREENS-01: mobile buyer bottom bar per the design handoff.
 *
 * Mobile keeps Каталог / Корзина / Закупки + an "Ещё" sheet with the remaining
 * sections — the sheet lists them instead of hiding Списки/Документы/Уведомления
 * behind an unrelated screen. Desktop hides the bar; the header nav remains
 * the full navigation there. Pure navigation, no permissions implied.
 *
 * The sheet is a real modal surface for keyboard and screen-reader users:
 * focus moves into it after mount, Tab stays inside, Escape works from
 * anywhere on the page, and closing returns focus to the "Ещё" trigger.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useApp } from "@/app/store";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function BuyerMobileNav(): ReactNode {
  const { messages } = useApp();
  const m = messages.mobileNav;
  const [open, setOpen] = useState(false);
  const moreButton = useRef<HTMLButtonElement | null>(null);
  const firstSheetLink = useRef<HTMLAnchorElement | null>(null);
  const sheet = useRef<HTMLDivElement | null>(null);

  const closeSheet = useCallback((focusBack = true): void => {
    setOpen(false);
    if (focusBack) moreButton.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    // The sheet is mounted only while open, so the first link exists now.
    firstSheetLink.current?.focus();

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSheet();
        return;
      }
      if (event.key !== "Tab") return;
      const container = sheet.current;
      if (!container) return;
      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      const inside = active !== null && container.contains(active);
      if (event.shiftKey) {
        if (!inside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    // Listen on the document: Escape must also work when focus is on the
    // backdrop or an element outside the sheet.
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, closeSheet]);

  function openSheet(): void {
    setOpen(true);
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
          ref={sheet}
          className="bottom-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={m.sheetLabel}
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
            <NavLink to="/settings" onClick={() => setOpen(false)}>
              {messages.nav.organization}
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
