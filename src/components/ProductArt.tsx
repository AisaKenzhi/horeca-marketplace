/**
 * Decorative pack illustrations for catalog and landing surfaces.
 *
 * They indicate the category only — never a verified photo of a real product
 * and never a pack size, because the real packaging is printed next to the art
 * as text. The component is always aria-hidden and the accessible name lives in
 * the product title/SKU text next to it.
 */
import type { ReactNode } from "react";

export type PackKind = "rice" | "oil" | "coffee" | "napkins" | "meat" | "generic";

export function ProductArt({
  kind = "generic",
  className,
}: {
  kind?: PackKind;
  className?: string;
}): ReactNode {
  return (
    <svg
      className={["pack", className].filter(Boolean).join(" ")}
      viewBox="0 0 130 150"
      aria-hidden="true"
      focusable="false"
    >
      {kind === "rice" ? (
        <>
          <path d="M38 26h54l6 104q-33 9-66 0z" fill="#e8e0c9" stroke="#c9bda0" />
          <path d="M38 26h54l1 17H37z" fill="#d8caa8" />
          <path
            d="M58 82c-8-14 7-30 7-38 0 8 15 24 7 38 8-2 10 12 0 18-10 6-22-2-14-18z"
            fill="#7d9464"
          />
          <path d="M65 96V64" stroke="#4f6a44" strokeWidth="2" />
          <text
            x="65"
            y="118"
            fontSize="8"
            fill="#6b7055"
            textAnchor="middle"
            letterSpacing="1"
          >
            РИС
          </text>
        </>
      ) : null}

      {kind === "oil" ? (
        <>
          <path
            d="M52 22h26v18l12 18v70q-25 9-50 0V58l12-18z"
            fill="#d9a746"
            stroke="#b78c30"
          />
          <rect x="51" y="12" width="28" height="14" rx="3" fill="#31563c" />
          <rect x="42" y="72" width="46" height="52" fill="#f7efd4" />
          <path d="M65 86c-10-12-21 6 0 20 21-14 10-32 0-20z" fill="#c4a23e" />
          <text x="65" y="118" fontSize="7" fill="#3b5035" textAnchor="middle">
            МАСЛО
          </text>
          <path d="M78 40v16h9" fill="none" stroke="#ecd08c" strokeWidth="4" />
        </>
      ) : null}

      {kind === "coffee" ? (
        <>
          <path d="M38 24l52-3 8 108-62 3z" fill="#274b3a" />
          <path d="M38 24l5 16 49-2-2-17" fill="#1d392d" />
          <rect x="43" y="58" width="48" height="56" fill="#e8d5b3" />
          <text
            x="67"
            y="72"
            fontSize="7"
            fill="#294433"
            textAnchor="middle"
            letterSpacing="1"
          >
            БЛЕНД
          </text>
          <ellipse
            cx="67"
            cy="88"
            rx="8"
            ry="12"
            transform="rotate(30 67 88)"
            fill="#71553c"
          />
          <path d="M72 78l-9 20" stroke="#e8d5b3" />
          <text x="67" y="108" fontSize="5" fill="#294433" textAnchor="middle">
            КОФЕ
          </text>
        </>
      ) : null}

      {kind === "napkins" ? (
        <>
          <path d="M22 62l72-20 16 66-72 20z" fill="#eee7d6" stroke="#cfc3a9" />
          <path d="M28 60l70-19 3 12-70 19z" fill="#dfd4bd" />
          <path d="M24 92l76-21 5 20-76 21z" fill="#2f5540" opacity="0.85" />
          <text
            x="66"
            y="96"
            fontSize="6"
            fill="#f3efe2"
            textAnchor="middle"
            transform="rotate(-15 66 96)"
          >
            SALFETKA
          </text>
        </>
      ) : null}

      {kind === "meat" ? (
        <>
          <path d="M31 42h68v82q-34 10-68 0z" fill="#e3d5c3" stroke="#c6b6a1" />
          <rect x="31" y="42" width="68" height="14" fill="#b3543c" />
          <path
            d="M50 74c12-10 30-10 34 4 4 14-14 26-28 20-14-6-16-16-6-24z"
            fill="#b3543c"
          />
          <text x="65" y="112" fontSize="7" fill="#7a4a3a" textAnchor="middle">
            МЯСО
          </text>
        </>
      ) : null}

      {kind === "generic" ? (
        <>
          <path d="M34 40h62v88q-31 9-62 0z" fill="#e6e2d3" stroke="#c9c2ad" />
          <rect x="34" y="40" width="62" height="15" fill="#cfd3c2" />
          <path d="M65 70v40M45 90h40" stroke="#8b9c7c" strokeWidth="2" />
        </>
      ) : null}
    </svg>
  );
}
