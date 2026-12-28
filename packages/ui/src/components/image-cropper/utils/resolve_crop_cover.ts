import type { ImageCropCover } from "../types/image_crop_cover.js";

/** Until its file is loaded, the proportions of a picture are not known and those of the stage. */
export function resolveCropCover(
  stage: { readonly width: number; readonly height: number },
  pictureRatio: number | null,
  angle: number,
): ImageCropCover {
  const ratio = pictureRatio ?? stage.width / stage.height;
  const width = Math.max(stage.width, stage.height * ratio);
  const height = Math.max(stage.height, stage.width / ratio);
  const radians = (angle * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const reachX = (stage.width * cos + stage.height * sin) / 2;
  const reachY = (stage.width * sin + stage.height * cos) / 2;
  const zoom = Math.max((reachX * 2) / width, (reachY * 2) / height);
  // Zooms have two decimals. Rounded up, no line of the stage stays uncovered.
  return { width, height, reachX, reachY, zoom: Math.ceil(zoom * 100 - 0.01) / 100 };
}
