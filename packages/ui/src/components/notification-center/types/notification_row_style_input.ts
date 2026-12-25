import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

export interface NotificationRowStyleInput {
  readonly config: ResolvedVolouxConfig;
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly tone: SemanticTone;
  readonly read: boolean;
  readonly selectable: boolean;
  readonly archiving: boolean;
  readonly rowHovered: boolean;
  readonly showRowActions: boolean;
  readonly hoveredButton: "read" | "archive" | null;
  readonly touchAction: string | undefined;
  readonly isSwiping: boolean;
  readonly swipeOffsetPx: number;
  readonly isRevealingRead: boolean;
  readonly reducedMotion: boolean;
  readonly staggerDelay: string | undefined;
}
