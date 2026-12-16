import type { MapCoordinate } from "../types/map-coordinate.js";

export function projectMapPoint(options: {
  readonly point: MapCoordinate;
  readonly center: MapCoordinate;
  readonly zoom: number;
}): { readonly xPercent: number; readonly yPercent: number } {
  const { point, center, zoom } = options;
  // Same visible span as the surface's pan math: 360deg of longitude across the width and 180deg
  // of latitude across the height at zoom 0. Using one span for both made pins travel at half
  // the speed of the backdrop on vertical pans.
  const lngSpan = 360 / 2 ** Math.max(1, Math.min(18, zoom));
  const latSpan = lngSpan / 2;
  const dx = (point.lng - center.lng) / lngSpan;
  const dy = (center.lat - point.lat) / latSpan;
  const xPercent = Math.min(94, Math.max(6, Math.round((50 + dx * 100) * 100) / 100));
  const yPercent = Math.min(90, Math.max(10, Math.round((50 + dy * 100) * 100) / 100));
  return { xPercent, yPercent };
}
