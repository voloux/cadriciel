import type { Ref, RefObject } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { LightboxItem } from "./lightbox_item.js";

export interface LightboxProps {
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly items: readonly LightboxItem[];
  readonly initialIndex?: number | undefined;
  readonly index?: number | undefined;
  readonly onIndexChange?: ((index: number) => void) | undefined;
  readonly minZoom?: number | undefined;
  readonly maxZoom?: number | undefined;
  readonly zoomStep?: number | undefined;
  readonly showThumbnails?: boolean | undefined;
  readonly closeOnBackdrop?: boolean | undefined;
  readonly initialFocusRef?: RefObject<unknown> | undefined;
  readonly finalFocusRef?: RefObject<unknown> | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
