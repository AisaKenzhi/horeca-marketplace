/**
 * Disclosure page per the Product Ready design: a single hero stating plainly
 * what this prototype is, then the FAQ that carries the honest limits.
 *
 * The legal/agreement sections stay an explicit stub: no contract text has
 * been approved, so nothing here links to a real signup or a fake policy.
 */
import type { ReactNode } from "react";
import { defaultLocale, getMessages } from "@/app/i18n";

export function AboutPage(): ReactNode {
  const m = getMessages(defaultLocale()).about;
  return (
    <div className="landing">
      <section className="hero hero-solo" aria-labelledby="about-title">
        <div className="hero-copy">
          <p className="eyebrow">{m.eyebrow}</p>
          <h1 id="about-title">
            {m.title}
            <em>{m.titleAccent}</em>
          </h1>
          <p className="hero-lead">{m.lead}</p>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="about-faq">
        <div className="section-title">
          <div>
            <h2 id="about-faq">Частые вопросы</h2>
          </div>
        </div>
        <div className="faq-list">
          {m.faq.map((item) => (
            <details key={item.q} className="faq">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
