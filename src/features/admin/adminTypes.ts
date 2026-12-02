import type { AdminOverview } from "./adminOverview";

/** Loading/error contract shared by the read-only admin sections. */
export interface AdminPageData {
  readonly overview: AdminOverview | null;
  readonly loading: boolean;
  readonly error: string;
  readonly onRetry: () => void;
}
