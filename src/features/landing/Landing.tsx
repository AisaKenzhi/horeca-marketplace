/**
 * Modern public entry screen for the local beta testing slice.
 *
 * The full disclosure lives on the dedicated /about page; the working screens
 * stay clean. This does NOT claim a live marketplace: no real orders, payments,
 * deliveries, notifications or external data are presented.
 */
import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { defaultLocale, getMessages } from "@/app/i18n";

export function Landing(): ReactNode {
  const messages = getMessages(defaultLocale());
  const m = messages.landing;
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <div className="landing landing-modern">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-top">
          <span className="landing-badge">{m.heroBadge}</span>
          <div className="landing-auth">
            <button
              type="button"
              className="landing-auth-button"
              aria-expanded={authOpen}
              aria-controls="landing-auth-menu"
              onClick={() => setAuthOpen((open) => !open)}
            >
              {m.authLabel}
            </button>
            {authOpen ? (
              <div id="landing-auth-menu" className="landing-auth-menu" role="group">
                <NavLink to="/account?intent=buyer" onClick={() => setAuthOpen(false)}>
                  {m.loginClient}
                </NavLink>
                <NavLink to="/account?intent=supplier" onClick={() => setAuthOpen(false)}>
                  {m.loginSupplier}
                </NavLink>
              </div>
            ) : null}
          </div>
        </div>

        <div className="landing-hero-body">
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
        </div>

        <div className="landing-hero-art" aria-hidden="true">
          <span className="landing-art-card landing-art-card-a" />
          <span className="landing-art-card landing-art-card-b" />
          <span className="landing-art-card landing-art-card-c" />
        </div>
      </section>

      <div className="landing-grid">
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
      </div>

      <p className="landing-about-link">
        <NavLink to="/about">{m.aboutLink}</NavLink>
      </p>
    </div>
  );
}
