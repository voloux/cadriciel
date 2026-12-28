import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface PanelSizeInput {
  /** What the app gives the dialog. */
  readonly style: PrimitiveStyle | undefined;
  /** The size that the dialog has by itself. Its `maxHeight` is the room in the window. */
  readonly own: Pick<PrimitiveStyle, "width" | "maxWidth" | "height" | "maxHeight">;
  /** Whether the frame has the height as well. Otherwise it is as high as the panel. */
  readonly isFrameHigh?: boolean | undefined;
}
