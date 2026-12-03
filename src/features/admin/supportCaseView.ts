/**
 * Presentation mapping for support-case statuses (shared by the queue and the
 * review screen). Kept out of the component files so fast refresh and lint stay
 * clean; no permissions live here.
 */
import type { StatusTone } from "@/components/primitives";
import type { SupportCaseStatus } from "@/domain/supportCases";

export function supportCaseStatusTone(status: SupportCaseStatus): StatusTone {
  switch (status) {
    case "open":
      return "warning";
    case "in_review":
      return "info";
    case "resolved":
      return "success";
    case "cancelled":
      return "neutral";
  }
}
