import type { ImageCropCorner } from "../types/image_crop_corner.js";

export const imageCropCorners: ReadonlyArray<{
  readonly corner: ImageCropCorner;
  readonly label: string;
  readonly cursor: "nwse-resize" | "nesw-resize";
}> = [
  { corner: "nw", label: "Resize crop top-left corner", cursor: "nwse-resize" },
  { corner: "ne", label: "Resize crop top-right corner", cursor: "nesw-resize" },
  { corner: "sw", label: "Resize crop bottom-left corner", cursor: "nesw-resize" },
  { corner: "se", label: "Resize crop bottom-right corner", cursor: "nwse-resize" },
];
