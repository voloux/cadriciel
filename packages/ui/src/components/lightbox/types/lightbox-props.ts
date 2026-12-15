import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { LightboxItem } from "./lightbox-item.js";

export interface LightboxProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly items: readonly LightboxItem[];
  readonly initialIndex?: number | undefined;
  readonly index?: number | undefined;
  readonly onIndexChange?: ((index: number) => void) | undefined;
  readonly minZoom?: number | undefined;
  readonly maxZoom?: number | undefined;
  readonly zoomStep?: number | undefined;
  readonly showThumbnails?: boolean | undefined;
  readonly closeOnBackdrop?: boolean | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
