import type { MapCoordinate } from "./map_coordinate.js";

export interface MapSurfaceState {
  readonly activeZoom: number;
  readonly homeZoom: number;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly viewCenter: MapCoordinate;
  readonly panOrigin: MapCoordinate;
  readonly activeSelectedId: string | null;
  readonly hoveredMarkerId: string | null;
  readonly width: number;
  readonly height: number;
  readonly lngSpan: number;
  readonly latSpan: number;
  readonly currentPanX: number;
  readonly currentPanY: number;
  readonly zoomScaleValue: number;
  readonly maxScaleValue: number;
  readonly backdropTransform: string;
  readonly viewportFocused: boolean;
  readonly reducedMotion: boolean;
  readonly wheelZoomEnabled: boolean;
}
