import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { StreamingCitation } from "./streaming_citation.js";
import type { StreamingFeedback } from "./streaming_feedback.js";
import type { StreamingToolCall } from "./streaming_tool_call.js";

export interface StreamingMessageProps {
  readonly content: string;
  readonly reasoning?: string | undefined;
  readonly streaming?: boolean | undefined;
  readonly citations?: readonly StreamingCitation[] | undefined;
  readonly toolCalls?: readonly StreamingToolCall[] | undefined;
  readonly defaultReasoningExpanded?: boolean | undefined;
  readonly flushSize?: number | undefined;
  readonly onCitationClick?: ((citation: StreamingCitation) => void) | undefined;
  readonly onCopy?: ((content: string) => void) | undefined;
  readonly onRegenerate?: (() => void) | undefined;
  readonly onFeedback?: ((feedback: StreamingFeedback) => void) | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
