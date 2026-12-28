import type { MapCoordinate } from "./map_coordinate.js";

export interface MapSurfaceOptions {
  readonly center: MapCoordinate;
  readonly zoom?: number | undefined;
  readonly hasOnZoomChange: boolean;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly selectedMarkerId?: string | null | undefined;
  readonly explicitWidth?: number | undefined;
  readonly height: number;
  readonly reducedMotion: boolean;
  readonly wheelZoomEnabled: boolean;
}
