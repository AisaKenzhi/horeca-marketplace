/**
 * BUY-SCREENS-01: mobile buyer bottom bar per the design handoff.
 *
 * Mobile keeps Каталог / Корзина / Закупки + an "Ещё" sheet with the remaining
 * sections — the sheet lists them instead of hiding Списки/Документы/Уведомления
 * behind an unrelated screen. Desktop hides the bar; the header nav remains
 * the full navigation there. Pure navigation, no permissions implied.
 */
import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import { WorkspaceMobileNav } from "@/components/WorkspaceMobileNav";

export function BuyerMobileNav(): ReactNode {
  const { messages } = useApp();
  const m = messages.mobileNav;

  return (
    <WorkspaceMobileNav
      id="buyer-more-sheet"
      ariaLabel={m.ariaLabel}
      moreLabel={m.more}
      sheetLabel={m.sheetLabel}
      closeLabel={m.close}
      primary={[
        { to: "/catalog", label: messages.nav.catalog, symbol: "▤" },
        // UI-POLISH-01: a real SVG icon instead of the `🗑` emoji, which
        // renders as tofu on some Linux systems and as a bin on macOS/mobile.
        { to: "/basket", label: messages.nav.basket, icon: "basket" },
        { to: "/procurement", label: messages.nav.procurement, symbol: "→" },
      ]}
      more={[
        { to: "/lists", label: messages.nav.lists },
        { to: "/documents", label: messages.nav.documents },
        { to: "/notifications", label: messages.nav.notifications },
        { to: "/settings", label: messages.nav.organization },
      ]}
    />
  );
}
