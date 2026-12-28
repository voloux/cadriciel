import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ImageCropperStyles {
  readonly foregroundColor: string;
  readonly handleBracketColor: string;
  readonly focusRingShadow: string;
  readonly rootStyle: PrimitiveStyle;
  readonly stageFrameStyle: PrimitiveStyle;
  readonly measuredStyle: PrimitiveStyle;
  readonly viewportStyle: PrimitiveStyle;
  readonly transformStyle: PrimitiveStyle;
  readonly imageStyle: PrimitiveStyle;
  readonly scrimColor: string;
  readonly maskStyle: PrimitiveStyle;
  readonly dimensionHudStyle: PrimitiveStyle;
  readonly dimensionHudTextStyle: PrimitiveStyle;
  readonly gridOverlayStyle: PrimitiveStyle;
  readonly gridCanvasStyle: PrimitiveStyle;
  readonly focusRingStyle: PrimitiveStyle;
  readonly toolbarStyle: PrimitiveStyle;
  readonly toolbarGroupStyle: PrimitiveStyle;
  readonly zoomValueStyle: PrimitiveStyle;
  readonly monoBtnTextStyle: PrimitiveStyle;
  readonly resetTextStyle: PrimitiveStyle;
  readonly ruleOfThirdsPaths: ReadonlyArray<{
    readonly d: string;
    readonly stroke: string;
    readonly strokeWidth: number;
  }>;
}
