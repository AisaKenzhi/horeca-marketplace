/**
 * Workspace mobile bottom bar with an accessible "Ещё" sheet.
 *
 * The design keeps the three primary sections in the bottom bar and puts the
 * remaining sections in a real modal sheet — not hidden behind an unrelated
 * screen. The sheet moves focus in, traps Tab, closes on Escape and returns
 * focus to the trigger. Pure navigation: it grants no permissions.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { Icon, type IconName } from "@/components/icons";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface WorkspaceMobileNavItem {
  readonly to: string;
  readonly label: string;
  /** Decorative glyph; the visible label carries the meaning. */
  readonly symbol?: string;
  /** Decorative SVG icon from the shared set; preferred over `symbol`. */
  readonly icon?: IconName;
  readonly end?: boolean;
}

export function WorkspaceMobileNav({
  id,
  ariaLabel,
  moreLabel,
  sheetLabel,
  closeLabel,
  primary,
  more,
}: {
  readonly id: string;
  readonly ariaLabel: string;
  readonly moreLabel: string;
  readonly sheetLabel: string;
  readonly closeLabel: string;
  readonly primary: readonly WorkspaceMobileNavItem[];
  readonly more: readonly WorkspaceMobileNavItem[];
}): ReactNode {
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
          id={id}
          ref={sheet}
          className="bottom-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={sheetLabel}
        >
          <div className="bottom-sheet-header">
            <h2 className="card-title">{sheetLabel}</h2>
            <button type="button" className="btn btn-ghost" onClick={() => closeSheet()}>
              {closeLabel}
            </button>
          </div>
          <nav className="bottom-sheet-links" aria-label={sheetLabel}>
            {more.map((item, index) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                ref={index === 0 ? firstSheetLink : undefined}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      ) : null}
      <nav className="bottom-nav" aria-label={ariaLabel}>
        {primary.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end ?? false}>
            {item.icon ? (
              <Icon name={item.icon} size={20} />
            ) : item.symbol ? (
              <span aria-hidden="true">{item.symbol}</span>
            ) : null}
            {item.label}
          </NavLink>
        ))}
        <button
          type="button"
          ref={moreButton}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => (open ? closeSheet() : setOpen(true))}
        >
          <span aria-hidden="true">⋯</span>
          {moreLabel}
        </button>
      </nav>
    </>
  );
}
