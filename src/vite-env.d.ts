/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEFAULT_LOCALE?: string;
  readonly VITE_STALENESS_HOURS?: string;
  readonly VITE_ENABLE_DEMO_TOOLS?: string;
  /** SEO-01: absolute public origin used by canonical/OG/sitemap. */
  readonly VITE_SITE_URL?: string;
  /** SEO-01: "true" excludes every route from indexing (staging/preview). */
  readonly VITE_NOINDEX?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
