import type { OpenChangeDetails } from "../types/open_change_details.js";
import type { OpenChangeReason } from "../types/open_change_reason.js";

export function createOpenChangeDetails(
  reason: OpenChangeReason,
  event?: unknown,
): OpenChangeDetails {
  let canceled = false;
  return {
    reason,
    event,
    get isCanceled(): boolean {
      return canceled;
    },
    cancel(): void {
      canceled = true;
    },
  };
}
