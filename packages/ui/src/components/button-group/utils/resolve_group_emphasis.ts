import { isValidElement } from "react";

import type { SurfaceEmphasis } from "@voloux/ui/surface";

import type { ButtonGroupChild } from "../types/button_group_child.js";

/**
 * Emphasis whose shadow an attached group casts: the one of its first button with a frame. A group
 * of ghost buttons has no frame, so it casts no shadow either.
 */
export function resolveGroupEmphasis(
  children: readonly ButtonGroupChild[],
  groupEmphasis: SurfaceEmphasis,
): SurfaceEmphasis {
  const emphases = children.map(({ node }) =>
    isValidElement<{ readonly emphasis?: SurfaceEmphasis }>(node)
      ? (node.props.emphasis ?? groupEmphasis)
      : groupEmphasis,
  );
  return emphases.find((emphasis) => emphasis !== "ghost") ?? "ghost";
}
