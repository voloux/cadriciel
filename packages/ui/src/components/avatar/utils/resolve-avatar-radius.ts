import { avatarSizeMap } from "../constants/avatar-size-map.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { AvatarShape } from "../types/avatar-shape.js";
import type { AvatarSize } from "../types/avatar-size.js";

/**
 * "rounded" follows the brand radius scale (so `geometry.radiusBase` restyles it like every other
 * control); "squircle" stays proportional to the avatar but never exceeds the configured radius
 * cap, which `radii.full` carries.
 */
export function resolveAvatarRadius(
  shape: AvatarShape,
  size: AvatarSize,
  radii: CompiledTokenSet["radii"],
): number {
  if (shape === "circle") {
    return radii.full;
  }
  if (shape === "square") {
    return 0;
  }
  if (shape === "rounded") {
    if (size === "xs" || size === "sm") {
      return radii.sm;
    }
    if (size === "md") {
      return radii.md;
    }
    if (size === "lg") {
      return radii.lg;
    }
    return radii.xl;
  }
  return Math.min(radii.full, Math.max(4, Math.round(avatarSizeMap[size].dimension * 0.26)));
}
