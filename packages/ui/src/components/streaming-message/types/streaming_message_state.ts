import type { StreamingBufferState } from "@voloux/ui/core";

import type { StreamingFeedback } from "./streaming_feedback.js";

export interface StreamingMessageState extends StreamingBufferState {
  readonly streaming: boolean;
  readonly reasoningExpanded: boolean;
  readonly selectedFeedback: StreamingFeedback | null;
  readonly hoveredAction: string | null;
  readonly focusedAction: string | null;
  readonly reducedMotion: boolean;
}
