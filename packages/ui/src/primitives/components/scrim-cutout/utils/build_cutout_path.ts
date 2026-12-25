import { NativeTextStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";

/** The outline of the container, and that of the opening in it, for the fill rule `evenodd`. */
export function buildCutoutPath(style: PrimitiveStyle, width: number, height: number): string {
  const [left = 0, top = 0, endGap = 0, bottomGap = 0, ownWidth, ownHeight, corner = 0] = [
    style.left,
    style.top,
    style.right,
    style.bottom,
    style.width,
    style.height,
    style.borderRadius,
  ].map((value) => NativeTextStyleResolver.parsePixels(value));
  const openWidth = ownWidth ?? width - left - endGap;
  const openHeight = ownHeight ?? height - top - bottomGap;
  const right = left + openWidth;
  const bottom = top + openHeight;
  const radius = Math.min(corner, openWidth / 2, openHeight / 2);
  const turnTo = (x: number, y: number): string => `A${radius} ${radius} 0 0 1 ${x} ${y}`;
  return [
    `M0 0H${width}V${height}H0Z`,
    `M${left + radius} ${top}`,
    `H${right - radius}${turnTo(right, top + radius)}`,
    `V${bottom - radius}${turnTo(right - radius, bottom)}`,
    `H${left + radius}${turnTo(left, bottom - radius)}`,
    `V${top + radius}${turnTo(left + radius, top)}Z`,
  ].join("");
}
