/**
 * Thin-line icons (1.5 px) used by the design-foundation shell.
 * Decorative by default: callers pass a text label where the icon is the only
 * visible content. No external icon package is introduced.
 */
import type { ReactNode } from "react";

const PATHS = {
  leaf: "M4 20c0-9 6-15 16-16 1 10-4 16-12 16M4 20c3-5 7-8 12-10",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  basket: "M4 8h16l-2 12H6zM8 8V6a4 4 0 018 0v2M9 12v4m6-4v4",
  orders: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  lists: "M4 5h16M4 12h16M4 19h10",
  documents: "M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6",
  bell: "M18 9a6 6 0 10-12 0c0 5-2 6-2 6h16s-2-1-2-6M10 20a2 2 0 004 0",
  search: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3",
  settings: "M4 7h16M4 17h16M9 7a2 2 0 104 0 2 2 0 00-4 0M11 17a2 2 0 104 0 2 2 0 00-4 0",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  pin: "M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 11a2 2 0 100-4 2 2 0 000 4",
  arrow: "M4 12h16M14 6l6 6-6 6",
  check: "M4 12l5 5L20 6",
  shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
  refresh: "M20 7v5h-5M4 17v-5h5M6 7a8 8 0 0113 3M18 17a8 8 0 01-13-3",
  box: "M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  filter: "M3 5h18M6 12h12M10 19h4",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
