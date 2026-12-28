import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FloatingActionButtonAction } from "./floating_action_button_action.js";

export interface FabSpeedDialItemProps {
  readonly action: FloatingActionButtonAction;
  readonly index: number;
  readonly totalCount: number;
  readonly exiting: boolean;
  readonly durationScale: number;
  readonly reducedMotion: boolean;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: PrimitiveStyle["fontWeight"];
  readonly radius: number;
  readonly gap: number;
  /** The width of the window without its margins, for a label that is longer. */
  readonly maxWidth: string;
  readonly paddingInline: number;
  readonly testId: string | undefined;
  readonly onSelect: (action: FloatingActionButtonAction) => void;
}
