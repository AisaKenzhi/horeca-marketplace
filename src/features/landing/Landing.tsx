/**
 * Public landing for the buyer path.
 *
 * Scope is deliberately narrow: a local, synthetic P0 prototype. The copy
 * never presents a live marketplace, a real order, a payment or a delivery.
 * All strings come from i18n; no external or "real world" data is used.
 */
import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { defaultLocale, getMessages } from "@/app/i18n";
import { Notice } from "@/components/primitives";

export function Landing(): ReactNode {
  const messages = getMessages(defaultLocale());
  const m = messages.landing;

  return (
    <div className="landing">
      <section className="card landing-hero" aria-labelledby="landing-title">
        <p className="eyebrow">{m.heroEyebrow}</p>
        <h1 id="landing-title">{m.heroTitle}</h1>
        <p className="landing-lead">{m.heroLead}</p>
        <div className="landing-actions">
          <NavLink to="/catalog" className="btn btn-primary">
            {m.ctaCatalog}
          </NavLink>
          <NavLink to="/account" className="btn btn-ghost">
            {m.ctaAccount}
          </NavLink>
        </div>
        <Notice tone="demo">{messages.app.demoBanner}</Notice>
      </section>

      <section className="card landing-section" aria-labelledby="landing-solves">
        <h2 id="landing-solves" className="card-title">
          {m.solvesTitle}
        </h2>
        <p>{m.solvesIntro}</p>
        <ul className="list-simple landing-list">
          {m.solves.map((item) => (
            <li key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="card landing-section" aria-labelledby="landing-categories">
        <h2 id="landing-categories" className="card-title">
          {m.categoriesTitle}
        </h2>
        <p>{m.categoriesIntro}</p>
        <ul className="landing-categories">
          {m.categoryNames.map((name) => (
            <li key={name} className="badge">
              {name}
            </li>
          ))}
        </ul>
        <p className="small muted">{m.categoriesNote}</p>
      </section>

      <section className="card landing-section" aria-labelledby="landing-steps">
        <h2 id="landing-steps" className="card-title">
          {m.stepsTitle}
        </h2>
        <p>{m.stepsIntro}</p>
        <ol className="landing-steps">
          {m.steps.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card landing-section" aria-labelledby="landing-limits">
        <h2 id="landing-limits" className="card-title">
          {m.limitsTitle}
        </h2>
        <p>{m.limitsIntro}</p>
        <ul className="landing-limits">
          {m.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
