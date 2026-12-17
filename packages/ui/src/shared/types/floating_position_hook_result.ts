import type { FloatingPositionResult } from "@voloux/ui/core";

export interface FloatingPositionHookResult extends FloatingPositionResult {
  readonly floatingCssVars: Readonly<Record<string, string>>;
  readonly floatingDataAttributes: Readonly<Record<string, string>>;
  readonly anchorStyle?: Readonly<Record<string, string>> | undefined;
  readonly floatingAnchorStyle?: Readonly<Record<string, string>> | undefined;
}
