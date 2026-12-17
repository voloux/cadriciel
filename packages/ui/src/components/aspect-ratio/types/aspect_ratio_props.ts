import type { ReactNode, Ref } from "react";

import type { BoxProps, PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export interface AspectRatioProps {
  readonly ratio?: number | undefined;
  readonly radius?: keyof CompiledTokenSet["radii"] | number | undefined;
  readonly overflow?: "hidden" | "visible" | undefined;
  readonly as?: BoxProps["as"];
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
