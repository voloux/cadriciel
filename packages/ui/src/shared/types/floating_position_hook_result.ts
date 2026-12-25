import type { FloatingPositionResult } from "@voloux/ui/core";

export interface FloatingPositionHookResult extends FloatingPositionResult {
  /** Tallest that the popup may get to stay in the window, but never less than a few rows. */
  readonly maxHeight: number;
  /** `true` when the popup is that tall, so that its content has to scroll. */
  readonly needsScroll: boolean;
  readonly floatingCssVars: Readonly<Record<string, string>>;
  readonly floatingDataAttributes: Readonly<Record<string, string>>;
  readonly anchorStyle?: Readonly<Record<string, string>> | undefined;
  readonly floatingAnchorStyle?: Readonly<Record<string, string>> | undefined;
}
