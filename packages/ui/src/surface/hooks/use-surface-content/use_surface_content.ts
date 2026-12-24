import { SurfaceContentController } from "../../controllers/surface_content_controller.js";
import { useVolouxContext } from "../use-voloux-context/index.js";

import type { SurfaceContentInput } from "../../types/surface_content_input.js";
import type { VolouxContextValue } from "../../types/voloux_context_value.js";

/**
 * Theme for content a component draws on its own surface. Returns the current context unchanged
 * unless the surface is solid or inverted, in which case the tokens and scheme are resolved against
 * that surface's fill.
 */
export function useSurfaceContent(input: SurfaceContentInput): VolouxContextValue {
  return SurfaceContentController.resolveContext(useVolouxContext(), input);
}
