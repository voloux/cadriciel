import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActionBarItem } from "./action_bar_item.js";

export interface ActionBarButtonProps {
  readonly action: ActionBarItem;
  readonly index: number;
  readonly durationScale: number;
  readonly reducedMotion: boolean;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: PrimitiveStyle["fontWeight"];
  readonly minHeight: number;
  readonly paddingInline: number;
  readonly gap: number;
  readonly radiusFull: number;
  /** Whether the label may end in an ellipsis, because this is the only action left in the bar. */
  readonly canShrink?: boolean | undefined;
  readonly testId: string | undefined;
  /** Names what the button shows. A new value asks for a new report through `onMeasure`. */
  readonly measureKey?: string | undefined;
  readonly onMeasure?: ((rect: BoundingRect) => void) | undefined;
  readonly onSelect: (action: ActionBarItem) => void;
}
