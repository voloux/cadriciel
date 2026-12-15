import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface KbdProps {
  readonly keys: readonly string[];
  readonly platform?: "auto" | "mac" | "ios" | "windows" | "linux" | "android" | undefined;
  readonly pressed?: boolean | undefined;
  readonly size?: "xs" | "sm" | "md" | undefined;
  readonly separator?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
