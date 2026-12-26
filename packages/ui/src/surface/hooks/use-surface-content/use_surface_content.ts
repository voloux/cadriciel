import { useContext } from "react";

import { SurfaceBackdropContext } from "../../context/surface_backdrop_context.js";
import { SurfaceContentController } from "../../controllers/surface_content_controller.js";
import { useVolouxContext } from "../use-voloux-context/index.js";

import type { SurfaceContentInput } from "../../types/surface_content_input.js";
import type { VolouxContextValue } from "../../types/voloux_context_value.js";

/**
 * Theme for content a component draws on its own surface. On solid and inverted surfaces, tokens
 * and scheme are resolved against the surface's fill. Elsewhere it is the current context, with
 * muted and toned text moved where the surface's tint would make it too faint.
 */
export function useSurfaceContent(input: SurfaceContentInput): VolouxContextValue {
  const surroundings = useContext(SurfaceBackdropContext) ?? undefined;
  return SurfaceContentController.resolveContext(useVolouxContext(), {
    ...input,
    backdrop: input.backdrop ?? surroundings,
  });
}
