import type { ImageCropValue } from "../types/image_crop_value.js";

export function isSameCrop(first: ImageCropValue, second: ImageCropValue): boolean {
  return (
    first.zoom === second.zoom &&
    first.rotation === second.rotation &&
    first.straightenAngle === second.straightenAngle &&
    first.offsetX === second.offsetX &&
    first.offsetY === second.offsetY &&
    first.frame?.x === second.frame?.x &&
    first.frame?.y === second.frame?.y &&
    first.frame?.width === second.frame?.width &&
    first.frame?.height === second.frame?.height
  );
}
