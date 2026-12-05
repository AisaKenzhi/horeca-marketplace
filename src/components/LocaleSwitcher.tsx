/**
 * LOC-01: runtime language switch.
 *
 * The demo locale is chosen locally and persisted in browser storage; no
 * server-side locale is claimed. The control is a plain labelled select so it
 * works with a keyboard and a screen reader, and the document `lang` attribute
 * follows the choice (see AppProvider).
 *
 * NOTE FOR REVIEW: the Kazakh strings in `src/app/i18n/**` are a working
 * translation of the critical path and still need a native-speaker pass before
 * a live pilot.
 */
import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import { LOCALES, type Locale } from "@/app/i18n";

export function LocaleSwitcher(): ReactNode {
  const { messages, config, setLocale } = useApp();

  return (
    <label className="persona-switcher locale-switcher">
      <span className="persona-label">{messages.shell.languageLabel}:</span>
      <select
        value={config.locale}
        onChange={(event) => {
          const next = event.target.value;
          if (LOCALES.includes(next as Locale)) setLocale(next as Locale);
        }}
        aria-label={messages.shell.languageLabel}
      >
        <option value="ru">{messages.shell.languageRu}</option>
        <option value="kk">{messages.shell.languageKk}</option>
      </select>
    </label>
  );
}
