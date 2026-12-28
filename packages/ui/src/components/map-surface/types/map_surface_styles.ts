import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MapVectorPath } from "./map_vector_path.js";

export interface MapSurfaceStyles {
  readonly foregroundColor: string;
  readonly mutedColor: string;
  readonly rootStyle: PrimitiveStyle;
  readonly measuredStyle: PrimitiveStyle;
  readonly viewportStyle: PrimitiveStyle;
  readonly gestureStyle: PrimitiveStyle;
  readonly backdropStyle: PrimitiveStyle;
  readonly canvasStyle: PrimitiveStyle;
  readonly controlsContainerStyle: PrimitiveStyle;
  readonly zoomInStyle: PrimitiveStyle;
  readonly zoomOutStyle: PrimitiveStyle;
  readonly recenterStyle: PrimitiveStyle;
  readonly zoomLevelStyle: PrimitiveStyle;
  readonly detailCardStyle: PrimitiveStyle;
  readonly detailColumnStyle: PrimitiveStyle;
  readonly detailTitleStyle: PrimitiveStyle;
  readonly detailDescriptionStyle: PrimitiveStyle;
  readonly detailCoordsStyle: PrimitiveStyle;
  readonly detailCloseStyle: PrimitiveStyle;
  readonly focusRingStyle: PrimitiveStyle;
  readonly mapGridPaths: readonly MapVectorPath[];
}
