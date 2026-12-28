import type { ImageCropCover } from "../types/image_crop_cover.js";

/** The nearest place at which a picture that is turned by `angle` degrees still covers the stage. */
export function limitCropOffset(
  offset: { readonly x: number; readonly y: number },
  cover: ImageCropCover,
  angle: number,
  zoom: number,
): { readonly x: number; readonly y: number } {
  const radians = (angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  // Offsets are whole pixels. Half of one more would uncover a line of the stage.
  const roomX = Math.max(0, Math.floor((cover.width * zoom) / 2 - cover.reachX + 0.001));
  const roomY = Math.max(0, Math.floor((cover.height * zoom) / 2 - cover.reachY + 0.001));
  const alongX = Math.max(0 - roomX, Math.min(roomX, offset.x * cos + offset.y * sin));
  const alongY = Math.max(0 - roomY, Math.min(roomY, offset.y * cos - offset.x * sin));
  // Adding 0 makes 0 of the -0 that rounding can give.
  return {
    x: Math.round(alongX * cos - alongY * sin) + 0,
    y: Math.round(alongX * sin + alongY * cos) + 0,
  };
}
