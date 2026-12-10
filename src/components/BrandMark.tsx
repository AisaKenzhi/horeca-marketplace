/**
 * Aspazo brand mark.
 *
 * The artwork mirrors `docs/brand/aspazo/mark.svg` (a rounded green tile with a
 * leaf, shelf and bowl). It is decorative: the accessible brand name lives in
 * the adjacent wordmark, so the SVG is always aria-hidden.
 */
import type { ReactNode } from "react";

export function BrandMark({ size = 30 }: { size?: number }): ReactNode {
  return (
    <svg
      className="brand-mark-svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="120" height="120" rx="30" fill="#284e3a" />
      <path d="M61 54 C46 47 44 30 58 18 C70 28 72 44 61 54 Z" fill="#a9c28a" />
      <path
        d="M61 54 C60 42 59 34 58 24"
        fill="none"
        stroke="#7fa265"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M74 50 C72 40 80 33 90 34 C90 44 84 50 74 50 Z" fill="#7fa265" />
      <rect x="20" y="58" width="80" height="9" rx="4.5" fill="#f5f4ef" />
      <path d="M28 67 H92 C92 86 78 98 60 98 C42 98 28 86 28 67 Z" fill="#f5f4ef" />
      <circle cx="60" cy="81" r="5" fill="#af4628" />
    </svg>
  );
}
