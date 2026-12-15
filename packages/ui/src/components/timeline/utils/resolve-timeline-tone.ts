import type { SemanticTone } from "@voloux/ui/tokens";

import type { TimelineStatus } from "../types/timeline-status.js";

export function resolveTimelineTone(status: TimelineStatus, tone?: SemanticTone): SemanticTone {
  if (tone !== undefined) {
    return tone;
  }
  if (status === "error") {
    return "danger";
  }
  if (status === "completed") {
    return "success";
  }
  if (status === "active") {
    return "brand";
  }
  return "neutral";
}
