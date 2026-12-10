/**
 * Category → decorative pack illustration mapping.
 *
 * Kept apart from the ProductArt component so the component module only
 * exports components (fast-refresh friendly). The art only indicates the
 * category: never a verified photo or a pack size.
 */
export type PackKind = "rice" | "oil" | "coffee" | "napkins" | "meat" | "generic";

const CATEGORY_ART: readonly { readonly match: RegExp; readonly kind: PackKind }[] = [
  { match: /бак|рис|мук|сахар|соль|круп|pantry|rice|flour|sugar|grain/i, kind: "rice" },
  { match: /кофе|напит|чай|вода|сок|coffee|drink|tea|water|juice/i, kind: "coffee" },
  { match: /масл|соус|уксус|oil|sauce|vinegar/i, kind: "oil" },
  { match: /зал|салфет|посуд|убор|floor|napkin|tableware|clean/i, kind: "napkins" },
  { match: /мяс|птиц|рыб|meat|poultry|fish/i, kind: "meat" },
];

/** Category label → decorative pack illustration. Never a product photo. */
export function packKindForCategory(category: string | undefined): PackKind {
  if (!category) return "generic";
  return CATEGORY_ART.find((entry) => entry.match.test(category))?.kind ?? "generic";
}
