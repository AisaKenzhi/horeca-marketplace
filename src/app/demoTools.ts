/**
 * BRAND-CLEAN-01 — opt-in demo tooling.
 *
 * The synthetic persona switcher and the demo-only admin tooling are review
 * aids, not product navigation. They are hidden in the default build and only
 * appear when the build explicitly opts in:
 *
 *   VITE_ENABLE_DEMO_TOOLS=true
 *
 * Local and CI test builds set the flag; the production build leaves it unset.
 * Hiding the tools never changes access: the repository/RLS boundary still
 * decides what a membership may read or mutate.
 */
export const DEMO_TOOLS_ENABLED: boolean =
  import.meta.env.VITE_ENABLE_DEMO_TOOLS === "true";
