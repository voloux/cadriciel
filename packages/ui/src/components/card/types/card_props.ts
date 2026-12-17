import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface CardProps {
  readonly as?: "div" | "article" | "section" | "aside" | undefined;
  readonly media?: ReactNode | undefined;
  readonly header?: ReactNode | undefined;
  readonly footer?: ReactNode | undefined;
  readonly children?: ReactNode | undefined;
  readonly interactive?: boolean | undefined;
  readonly selected?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly onLongPress?: (() => void) | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tier?: SurfaceTier | undefined;
  readonly tilt?: boolean | undefined;
  readonly sheen?: boolean | undefined;
  readonly padding?: number | undefined;
  readonly radius?: number | undefined;
  readonly containerQuery?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
