import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { SchemeTokenSet } from "./scheme-token-set.js";

export interface CompiledTokenSet {
  readonly config: ResolvedVolouxConfig;
  readonly light: SchemeTokenSet;
  readonly dark: SchemeTokenSet;
  readonly spacing: Record<string, number>;
  readonly radii: {
    readonly none: number;
    readonly xs: number;
    readonly sm: number;
    readonly md: number;
    readonly lg: number;
    readonly xl: number;
    readonly full: number;
  };
  readonly controlHeights: {
    readonly xs: number;
    readonly sm: number;
    readonly md: number;
    readonly lg: number;
    readonly xl: number;
  };
  readonly typography: {
    readonly xs: {
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    };
    readonly sm: {
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    };
    readonly md: {
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    };
    readonly lg: {
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    };
    readonly xl: {
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    };
    readonly displaySm: {
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    };
    readonly displayMd: {
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    };
    readonly displayLg: {
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    };
  };
}
