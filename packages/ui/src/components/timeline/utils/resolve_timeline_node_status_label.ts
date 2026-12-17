import type { TimelineStatus } from "../types/timeline_status.js";

export function resolveTimelineNodeStatusLabel(status: TimelineStatus): string | undefined {
  if (status === "completed") {
    return "Completed";
  }
  if (status === "error") {
    return "Error";
  }
  return undefined;
}
