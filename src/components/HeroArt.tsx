/**
 * Decorative grocery-bag illustration for the public hero.
 *
 * It is purely presentational and always aria-hidden: it shows a category mood,
 * never a real product, price or supplier claim. The accessible information on
 * the hero lives in the heading and the visible copy.
 */
import type { ReactNode } from "react";

export function HeroArt({ tagline }: { tagline: string }): ReactNode {
  return (
    <svg className="food-art" viewBox="0 0 480 420" aria-hidden="true" focusable="false">
      <ellipse cx="257" cy="367" rx="155" ry="24" fill="#b8c7a452" />
      <circle cx="265" cy="205" r="166" fill="#d9e1ca" />
      <path d="m260 153 41-127q10-18 20-7 11 8 3 29l-38 115" fill="#ccab6c" />
      <path d="m282 92 26 7m-17-39 26 7m-45 54 26 7" stroke="#ab8954" strokeWidth="3" />
      <path
        d="M327 168q-20-51 13-74 5 31 13 35 1-42 30-56 2 39-14 69 32-18 47-4-20 35-62 45"
        fill="#66834d"
      />
      <path d="m346 174 24-54" stroke="#3a603d" strokeWidth="3" />
      <path
        d="M153 171q-38-45-14-84 17 17 30 42-10-55 18-79 20 36 14 74 16-40 43-31-1 39-39 81"
        fill="#476b42"
      />
      <path d="m188 174-7-77" fill="none" stroke="#8eaa6b" strokeWidth="3" />
      <g transform="translate(219 91) rotate(10 30 80)">
        <path d="m5 18 50-5 5 144-62 0z" fill="#385640" />
        <rect x="8" y="54" width="43" height="67" fill="#f0e6cc" />
        <text
          x="29"
          y="79"
          fontFamily="Georgia"
          fontSize="12"
          fill="#385640"
          textAnchor="middle"
        >
          coffee
        </text>
        <path d="m22 88 13 0m-14 7 15 0" stroke="#b49b70" />
      </g>
      <path d="m133 177 231-1-18 183q-102 22-201-1z" fill="#bc9560" />
      <path d="m145 194 207-1-18 154q-90 17-175-1z" fill="#cba774" />
      <path
        d="M193 192v-25a58 58 0 01116 0v25"
        fill="none"
        stroke="#9d7e50"
        strokeWidth="8"
      />
      <path
        d="M194 191v-26a57 57 0 01114 0v26"
        fill="none"
        stroke="#e3c492"
        strokeWidth="5"
      />
      <path d="m156 213 10 123m173-123-13 124" stroke="#dabb8c" strokeWidth="2" />
      <text
        x="251"
        y="281"
        fill="#4e6243"
        fontFamily="Georgia, serif"
        fontSize="39"
        textAnchor="middle"
        letterSpacing="-2"
      >
        aspazo.
      </text>
      <text
        className="hero-art-tagline"
        x="251"
        y="300"
        fill="#5a6449"
        fontFamily="Arial"
        fontSize="7"
        letterSpacing="3"
        textAnchor="middle"
      >
        {tagline}
      </text>
      <circle cx="118" cy="332" r="34" fill="#bb583a" />
      <path d="m119 297 6-15m-5 15-12-4m13 4 10-7" stroke="#476b42" strokeWidth="4" />
      <ellipse
        cx="386"
        cy="338"
        rx="27"
        ry="19"
        transform="rotate(-20 386 338)"
        fill="#d1b15d"
      />
      <path d="m374 338 24-7" stroke="#b49446" strokeWidth="2" />
      <path d="m78 364 54-1m225 13 40-3" stroke="#a8b698" strokeWidth="2" />
    </svg>
  );
}
