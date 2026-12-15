import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/ui/surface";

export interface StickyHeaderProps {
  readonly scrolled?: boolean | undefined;
  readonly scrollOffset?: number | undefined;
  readonly threshold?: number | undefined;
  readonly hideOnScroll?: boolean | undefined;
  readonly safeArea?: boolean | undefined;
  readonly pinnedEmphasis?: SurfaceEmphasis | undefined;
  readonly pinnedTier?: SurfaceTier | undefined;
  readonly padding?: number | string | undefined;
  readonly as?: "header" | "div" | "nav" | undefined;
  readonly role?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
