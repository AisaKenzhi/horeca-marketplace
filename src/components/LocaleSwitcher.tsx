/**
 * LOC-01/LOC-02: runtime language switch.
 *
 * The locale is chosen locally and persisted in browser storage; no
 * server-side locale is claimed. LOC-02 turned the select into a compact
 * flag control placed in the public header next to the sign-in action (and in
 * the workspace header). It stays keyboard- and screen-reader-accessible: the
 * trigger opens a `listbox`, options are real buttons, Escape closes and
 * restores focus, and the document `lang` attribute follows the choice (see
 * AppProvider).
 *
 * Language names are always shown in their own language (Русский, Қазақша,
 * English) so a user can find theirs regardless of the active locale.
 *
 * NOTE FOR REVIEW: the Kazakh and English strings in `src/app/i18n/**` are
 * working translations and still need a native-speaker pass before a live
 * pilot.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useApp } from "@/app/store";
import { LOCALES, type Locale } from "@/app/i18n";

interface LanguageOption {
  readonly locale: Locale;
  /** Always in the language itself, independent of the active locale. */
  readonly nativeName: string;
}

const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { locale: "ru", nativeName: "Русский" },
  { locale: "kk", nativeName: "Қазақша" },
  { locale: "en", nativeName: "English" },
];

/** Decorative, simplified flat flags; the accessible name is the text label. */
function Flag({ locale, size = 16 }: { locale: Locale; size?: number }): ReactNode {
  const common = {
    width: size,
    height: size * 0.75,
    viewBox: "0 0 24 18",
    "aria-hidden": true as const,
    focusable: "false" as const,
  };
  if (locale === "ru") {
    return (
      <svg {...common} className="flag flag-ru">
        <rect width="24" height="6" y="0" fill="#fff" />
        <rect width="24" height="6" y="6" fill="#0039a6" />
        <rect width="24" height="6" y="12" fill="#d52b1e" />
      </svg>
    );
  }
  if (locale === "kk") {
    return (
      <svg {...common} className="flag flag-kk">
        <rect width="24" height="18" fill="#00afca" />
        <circle cx="12" cy="9" r="3.4" fill="#fdda24" />
        <rect x="10.4" y="12.2" width="3.2" height="0.6" rx="0.3" fill="#fdda24" />
        <rect x="10.4" y="12.9" width="3.2" height="0.6" rx="0.3" fill="#fdda24" />
      </svg>
    );
  }
  return (
    <svg {...common} className="flag flag-en">
      <rect width="24" height="18" fill="#012169" />
      <path d="M0 0l24 18M24 0L0 18" stroke="#fff" strokeWidth="3.4" />
      <path d="M0 0l24 18M24 0L0 18" stroke="#c8102e" strokeWidth="1.8" />
      <path d="M12 0v18M0 9h24" stroke="#fff" strokeWidth="5.4" />
      <path d="M12 0v18M0 9h24" stroke="#c8102e" strokeWidth="3" />
    </svg>
  );
}

export function LocaleSwitcher(): ReactNode {
  const { messages, config, setLocale } = useApp();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const options = LANGUAGE_OPTIONS.filter((option) => LOCALES.includes(option.locale));
  const current =
    options.find((option) => option.locale === config.locale) ?? options[0]!;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      const root = rootRef.current;
      if (root && event.target instanceof Node && !root.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Move focus into the open listbox, on the active language, for keyboard use.
  useEffect(() => {
    if (!open) return;
    const index = LANGUAGE_OPTIONS.findIndex((option) => option.locale === config.locale);
    optionRefs.current[index === -1 ? 0 : index]?.focus();
  }, [open, config.locale]);

  const choose = (locale: Locale): void => {
    setLocale(locale);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const focusOption = (index: number): void => {
    const count = options.length;
    if (count === 0) return;
    const next = optionRefs.current[((index % count) + count) % count];
    next?.focus();
  };

  const onOptionKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusOption(index + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusOption(options.length - 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  return (
    <div ref={rootRef} className="locale-switcher">
      <button
        ref={triggerRef}
        type="button"
        className="locale-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        <span className="sr-only">{messages.shell.languageLabel}</span>
        <Flag locale={current.locale} />
        <span className="locale-name">{current.nativeName}</span>
        <svg aria-hidden="true" focusable="false" width="9" height="6" viewBox="0 0 9 6">
          <path
            d="M1 1l3.5 3.5L8 1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      </button>
      {open ? (
        <ul
          className="locale-menu"
          role="listbox"
          aria-label={messages.shell.languageLabel}
        >
          {options.map((option, index) => (
            <li key={option.locale} role="presentation">
              <button
                ref={(node) => {
                  optionRefs.current[index] = node;
                }}
                type="button"
                role="option"
                data-locale={option.locale}
                aria-selected={option.locale === config.locale}
                lang={option.locale}
                onClick={() => choose(option.locale)}
                onKeyDown={(event) => onOptionKeyDown(event, index)}
              >
                <Flag locale={option.locale} />
                <span className="locale-name">{option.nativeName}</span>
                {option.locale === config.locale ? (
                  <span className="locale-check" aria-hidden="true" />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
