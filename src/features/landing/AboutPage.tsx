/** Dedicated disclosure page. Full honest statement lives here, not on every screen. */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { defaultLocale, getMessages } from "@/app/i18n";

export function AboutPage(): ReactNode {
  const m = getMessages(defaultLocale()).about;
  return (
    <section className="card account-section about-page" aria-labelledby="about-title">
      <h1 id="about-title" className="card-title">
        {m.title}
      </h1>
      <p>{m.intro}</p>
      <ul className="list-simple">
        {m.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <Link to="/" className="btn btn-ghost">
        {m.back}
      </Link>
    </section>
  );
}
