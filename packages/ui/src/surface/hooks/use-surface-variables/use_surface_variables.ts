import { useContext, useMemo } from "react";

import { NativeLengthResolver, NativeViewportContext } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { SurfaceBackdropContext } from "../../context/surface_backdrop_context.js";
import { VolouxContext } from "../../context/voloux_context.js";
import { BackdropColorResolver } from "../../utils/backdrop_color_resolver.js";

/**
 * The custom properties the nearest surface publishes on the web, as plain values, and the size of
 * the window. The native primitives look `var(--vx-…)` styles and lengths such as `100vw` up here,
 * because React Native knows neither.
 */
export function useSurfaceVariables(): Readonly<Record<string, string>> {
  const context = useContext(VolouxContext);
  const backdrop = useContext(SurfaceBackdropContext);
  const viewport = useContext(NativeViewportContext);
  return useMemo(() => {
    const viewportVariables =
      viewport === null ? {} : NativeLengthResolver.buildVariables(viewport);
    if (context === null) {
      return viewportVariables;
    }
    const { activeTokens, config } = context;
    const behind = backdrop ?? activeTokens.canvas;
    return {
      ...viewportVariables,
      ...TonalFillResolver.buildCssVars(activeTokens, behind, config.color.contrast),
      [BackdropColorResolver.CSS_VAR]: behind,
    };
  }, [context, backdrop, viewport]);
}
