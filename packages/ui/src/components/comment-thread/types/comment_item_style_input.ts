import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface CommentItemStyleInput {
  readonly config: ResolvedVolouxConfig;
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly depth: number;
  readonly shouldIndent: boolean;
  readonly resolved: boolean;
  readonly isCollapsed: boolean;
  readonly canSubmitReply: boolean;
  readonly hasReactions: boolean;
  readonly reducedMotion: boolean;
  readonly staggerDelay: string | undefined;
}
