import type { MapCoordinate } from "../types/map-coordinate.js";

export function projectMapPoint(options: {
  readonly point: MapCoordinate;
  readonly center: MapCoordinate;
  readonly zoom: number;
}): { readonly xPercent: number; readonly yPercent: number } {
  const { point, center, zoom } = options;
  const span = 360 / 2 ** Math.max(1, Math.min(18, zoom));
  const dx = (point.lng - center.lng) / span;
  const dy = (center.lat - point.lat) / span;
  const xPercent = Math.min(94, Math.max(6, Math.round((50 + dx * 100) * 100) / 100));
  const yPercent = Math.min(90, Math.max(10, Math.round((50 + dy * 100) * 100) / 100));
  return { xPercent, yPercent };
}
