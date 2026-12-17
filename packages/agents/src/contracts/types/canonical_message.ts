import type { CanonicalContentPart } from "./canonical_content_part.js";

export interface CanonicalMessage {
  readonly role: "system" | "user" | "assistant" | "tool";
  readonly content: readonly CanonicalContentPart[];
  readonly cacheBreakpoint?: boolean;
  readonly name?: string;
  readonly toolCallId?: string;
}
