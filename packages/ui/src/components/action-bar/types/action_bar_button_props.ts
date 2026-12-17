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
  readonly testId: string | undefined;
  readonly onSelect: (action: ActionBarItem) => void;
}
