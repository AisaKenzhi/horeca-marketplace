/**
 * Public supplier entry page per the Product Ready design: the same landing
 * composition with a supplier hero and a supplier call to action.
 *
 * The "Стать поставщиком" action carries the UI-only registration intent;
 * it is never moderation: the profile starts as pending and publication is
 * a separate server-side decision.
 */
import type { ReactNode } from "react";
import { useApp } from "@/app/store";
import { ButtonLink } from "@/components/primitives";
import { Icon } from "@/components/icons";
import { HeroArt } from "@/components/HeroArt";

const VALUE_ICONS = ["box", "shield", "refresh"] as const;

export function ForSuppliers(): ReactNode {
  const { messages } = useApp();
  const m = messages.forSuppliers;

  return (
    <div className="landing">
      <section className="hero" aria-labelledby="suppliers-title">
        <div className="hero-copy">
          <p className="eyebrow">{m.heroEyebrow}</p>
          <h1 id="suppliers-title">
            {m.heroTitle}
            <em>{m.heroTitleAccent}</em>
          </h1>
          <p className="hero-lead">{m.heroLead}</p>
          <div className="hero-actions">
            <ButtonLink to="/account?intent=supplier&mode=sign_up" variant="primary">
              {m.ctaRegister}
              <Icon name="arrow" size={15} />
            </ButtonLink>
            <ButtonLink to="/supplier" variant="outline">
              {m.ctaCabinet}
            </ButtonLink>
          </div>
          <p className="hero-note">{m.heroNote}</p>
        </div>

        <div className="hero-art" aria-hidden="true">
          <HeroArt
            tagline={`${messages.shell.brandTaglineFirst} ${messages.shell.brandTaglineSecond}`}
          />
          <div className="floatcard top">
            <div className="topline">
              <span className="circle-icon">
                <Icon name="lists" size={15} />
              </span>
              <div>
                <strong>{m.floatRequestsTitle}</strong>
                <p>{m.floatRequestsSubtitle}</p>
              </div>
            </div>
            {m.floatRequestRows.map((row) => (
              <div className="mini-row" key={row.label}>
                <span>{row.label}</span>
                <span>{row.note}</span>
              </div>
            ))}
            <div className="progress-track" />
            <p>{m.floatRequestsFooter}</p>
          </div>
          <div className="floatcard bottom">
            <div className="topline">
              <span className="circle-icon">
                <Icon name="check" size={16} />
              </span>
              <div>
                <strong>{m.floatChangesTitle}</strong>
                <p>{m.floatChangesBody}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="suppliers-values">
        <div className="section-title">
          <div>
            <p className="eyebrow">{m.valuesEyebrow}</p>
            <h2 id="suppliers-values">{m.valuesTitle}</h2>
          </div>
        </div>
        <div className="value-strip value-strip-plain">
          {m.values.map((value, index) => (
            <div key={value.title}>
              <span className="value-icon">
                <Icon name={VALUE_ICONS[index] ?? "box"} size={25} />
              </span>
              <div>
                <strong>{value.title}</strong>
                <p>{value.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section" aria-labelledby="suppliers-steps">
        <div className="section-title">
          <div>
            <h2 id="suppliers-steps">{m.stepsTitle}</h2>
          </div>
        </div>
        <ol className="steps">
          {m.steps.map((step, index) => (
            <li key={step}>
              <span className="step-number" aria-hidden="true">
                {String(index + 1).padStart(2, "0")} /
              </span>
              <h3>{step}</h3>
            </li>
          ))}
        </ol>
        <ul className="limits-list">
          {m.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>

      <section className="supplier-cta" aria-labelledby="suppliers-cta">
        <div>
          <p className="eyebrow">{m.ctaEyebrow}</p>
          <h2 id="suppliers-cta">{m.ctaTitle}</h2>
          <p>{m.ctaBody}</p>
        </div>
        <ButtonLink to="/supplier" variant="outline" className="btn-light">
          {m.ctaAction}
          <Icon name="arrow" size={15} />
        </ButtonLink>
      </section>
    </div>
  );
}
