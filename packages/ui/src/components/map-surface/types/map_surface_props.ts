import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MapCoordinate } from "./map_coordinate.js";
import type { MapMarker } from "./map_marker.js";

export interface MapSurfaceProps {
  readonly center: MapCoordinate;
  readonly zoom?: number | undefined;
  readonly minZoom?: number | undefined;
  readonly maxZoom?: number | undefined;
  readonly markers?: readonly MapMarker[] | undefined;
  /** The marker that is shown as selected, or `null` for none. */
  readonly selectedMarkerId?: string | null | undefined;
  readonly onSelectMarker?: ((markerId: string | null) => void) | undefined;
  readonly onZoomChange?: ((zoom: number) => void) | undefined;
  readonly onCenterChange?: ((center: MapCoordinate) => void) | undefined;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
