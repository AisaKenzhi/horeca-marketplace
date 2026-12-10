/**
 * SEO-01 — keeps the document head in sync with the route and locale.
 *
 * Rendered once inside the router. Rendering nothing is intentional: the
 * component only updates existing/new head tags in an effect.
 */
import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useApp } from "@/app/store";
import { applyDocumentSeo, resolveSeo } from "@/app/seo";

export function SeoManager(): ReactNode {
  const { messages, config } = useApp();
  const { pathname } = useLocation();

  useEffect(() => {
    applyDocumentSeo(resolveSeo({ pathname, locale: config.locale, messages }));
  }, [pathname, config.locale, messages]);

  return null;
}
