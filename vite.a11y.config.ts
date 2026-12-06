import { defineConfig, mergeConfig } from "vite";
import { createBaseConfig } from "./vite.config.ts";

const EMPTY_ENV_DIR = "test-results/a11y-runtime/env";

/**
 * Build configuration for the A11Y-MANUAL-01 screen-reader evidence run.
 *
 * The evidence must be a demo build. Vite loads `.env` / `.env.local` from the
 * project root in every mode, and a developer's local Supabase setup lives in
 * `.env.local` — that would silently turn /admin into the account screen while
 * the harness records the bundle as "demo". Pointing envDir at the empty
 * runtime directory disables all env files, so the build is deterministic and
 * matches the no-backend demo path the transcripts claim to cover.
 */
export default mergeConfig(
  createBaseConfig("production", EMPTY_ENV_DIR),
  defineConfig({
    envDir: EMPTY_ENV_DIR,
  }),
);
