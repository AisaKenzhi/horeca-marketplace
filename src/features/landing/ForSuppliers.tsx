/** Public supplier entry page. Registration is a UI intent, never moderation. */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { defaultLocale, getMessages } from "@/app/i18n";

export function ForSuppliers(): ReactNode {
  const m = getMessages(defaultLocale()).forSuppliers;
  return (
    <div className="site-page">
      <section className="card site-hero" aria-labelledby="suppliers-title">
        <p className="eyebrow">HoReCa · для поставщиков</p>
        <h1 id="suppliers-title">{m.title}</h1>
        <p className="site-lead">{m.lead}</p>
        <Link to="/account?intent=supplier" className="btn btn-primary">
          {m.cta}
        </Link>
      </section>

      <section className="card site-section" aria-labelledby="suppliers-values">
        <h2 id="suppliers-values" className="card-title">
          Что получает поставщик
        </h2>
        <ul className="list-simple">
          {m.values.map((value) => (
            <li key={value.title}>
              <h3>{value.title}</h3>
              <p>{value.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="card site-section" aria-labelledby="suppliers-steps">
        <h2 id="suppliers-steps" className="card-title">
          {m.stepsTitle}
        </h2>
        <ol className="landing-steps">
          {m.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="card site-section" aria-labelledby="suppliers-limits">
        <h2 id="suppliers-limits" className="card-title">
          {m.limitsTitle}
        </h2>
        <ul className="list-simple">
          {m.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
