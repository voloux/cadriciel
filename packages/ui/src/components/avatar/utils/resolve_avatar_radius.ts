import { avatarSizeMap } from "../constants/avatar_size_map.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { AvatarShape } from "../types/avatar_shape.js";
import type { AvatarSize } from "../types/avatar_size.js";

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
