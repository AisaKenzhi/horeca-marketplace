/**
 * Public entry screen for the local beta slice, laid out per the Product Ready
 * design handoff. The full disclosure lives on /about; this screen does not
 * claim a live marketplace, real orders, payments or external data.
 */
import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { defaultLocale, getMessages } from "@/app/i18n";
import { Button, ButtonLink } from "@/components/primitives";
import { Icon, type IconName } from "@/components/icons";
import { HeroArt } from "@/components/HeroArt";
import { ProductArt, type PackKind } from "@/components/ProductArt";

const CATEGORY_ART: readonly PackKind[] = ["rice", "coffee", "oil", "napkins"];

const HIGHLIGHT_ICONS: readonly IconName[] = ["box", "shield", "refresh"];

export function Landing(): ReactNode {
  const messages = getMessages(defaultLocale());
  const m = messages.landing;
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <div className="landing">
      <section className="hero" aria-labelledby="landing-title">
        <div className="hero-copy">
          <p className="hero-badge">{m.heroBadge}</p>
          <p className="eyebrow">{m.heroEyebrow}</p>
          <h1 id="landing-title">
            {m.heroTitle}
            <em>{m.heroTitleAccent}</em>
          </h1>
          <p className="hero-lead">{m.heroLead}</p>
          <div className="hero-actions">
            <ButtonLink to="/catalog" variant="primary">
              {m.ctaCatalog}
              <Icon name="arrow" size={15} />
            </ButtonLink>
            <ButtonLink to="/about" variant="outline">
              {m.ctaHowItWorks}
            </ButtonLink>
          </div>

          <div className="landing-auth">
            <Button
              variant="ghost"
              aria-expanded={authOpen}
              aria-controls="landing-auth-menu"
              onClick={() => setAuthOpen((open) => !open)}
            >
              {m.authLabel} <Icon name="user" size={15} />
            </Button>
            {authOpen ? (
              <div
                id="landing-auth-menu"
                className="landing-auth-menu"
                role="group"
                aria-label={m.authLabel}
              >
                <NavLink to="/account?intent=buyer" onClick={() => setAuthOpen(false)}>
                  {m.loginClient}
                </NavLink>
                <NavLink to="/account?intent=supplier" onClick={() => setAuthOpen(false)}>
                  {m.loginSupplier}
                </NavLink>
              </div>
            ) : null}
          </div>
          <p className="hero-note">
            Концепт · синтетические данные · реальные заявки не создаются
          </p>
        </div>

        <div className="hero-art" aria-hidden="true">
          <HeroArt />
          <div className="floatcard top">
            <div className="topline">
              <span className="circle-icon">
                <Icon name="lists" size={15} />
              </span>
              <div>
                <strong>Закупка на неделю</strong>
                <p>Список для вашей кухни</p>
              </div>
            </div>
            <div className="mini-row">
              <span>Бакалея</span>
              <span>02 позиции</span>
            </div>
            <div className="mini-row">
              <span>Кофе и напитки</span>
              <span>01 позиция</span>
            </div>
            <div className="progress-track" />
            <p>Условия по каждому поставщику</p>
          </div>
          <div className="floatcard bottom">
            <div className="topline">
              <span className="circle-icon">
                <Icon name="check" size={16} />
              </span>
              <div>
                <strong>Изменения — по согласию</strong>
                <p>Вы видите, что и почему меняется</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="value-strip">
        {m.highlights.map((point, index) => (
          <div key={point.title}>
            <span className="value-icon">
              <Icon name={HIGHLIGHT_ICONS[index] ?? "box"} size={25} />
            </span>
            <div>
              <strong>{point.title}</strong>
              <p>{point.body}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="landing-section" aria-labelledby="landing-categories">
        <div className="section-title">
          <div>
            <p className="eyebrow">То, что нужно вашему делу</p>
            <h2 id="landing-categories">{m.categoriesTitle}</h2>
          </div>
          <p>{m.categoriesIntro}</p>
        </div>
        <div className="categories">
          {m.categoryNames.map((name, index) => (
            <NavLink key={name} to="/catalog" className="category">
              <strong>{name}</strong>
              <p>{m.categoryNotes[index] ?? ""}</p>
              <ProductArt
                kind={CATEGORY_ART[index % CATEGORY_ART.length] ?? "rice"}
                className="category-pack"
              />
            </NavLink>
          ))}
        </div>
      </section>

      <section className="landing-section" aria-labelledby="landing-steps">
        <div className="section-title">
          <div>
            <h2 id="landing-steps">{m.stepsTitle}</h2>
          </div>
          <p>{m.stepsIntro}</p>
        </div>
        <ol className="steps">
          {m.steps.map((step, index) => (
            <li key={step.title}>
              <span className="step-number" aria-hidden="true">
                {String(index + 1).padStart(2, "0")} /
              </span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="supplier-cta" aria-labelledby="landing-supplier">
        <div>
          <p className="eyebrow">{m.supplierCtaEyebrow}</p>
          <h2 id="landing-supplier">{m.supplierCtaTitle}</h2>
          <p>{m.supplierCtaBody}</p>
        </div>
        <ButtonLink to="/for-suppliers" variant="outline" className="btn-light">
          {m.supplierCtaAction}
          <Icon name="arrow" size={15} />
        </ButtonLink>
      </section>
    </div>
  );
}
