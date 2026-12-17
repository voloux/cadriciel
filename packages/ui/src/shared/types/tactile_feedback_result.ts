import type { HapticEvent } from "@voloux/ui/motion";

export interface TactileFeedbackResult {
  readonly trigger: (event: HapticEvent) => void;
  readonly cancel: () => void;
}
