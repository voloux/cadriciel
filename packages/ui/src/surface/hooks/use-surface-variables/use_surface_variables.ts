import { useContext, useMemo } from "react";

import { TonalFillResolver } from "@voloux/ui/tokens";

import { SurfaceBackdropContext } from "../../context/surface_backdrop_context.js";
import { VolouxContext } from "../../context/voloux_context.js";
import { BackdropColorResolver } from "../../utils/backdrop_color_resolver.js";

/**
 * The custom properties the nearest surface publishes on the web, as plain values. The native
 * primitives look `var(--vx-…)` styles up here, because React Native has no custom properties.
 */
export function useSurfaceVariables(): Readonly<Record<string, string>> {
  const context = useContext(VolouxContext);
  const backdrop = useContext(SurfaceBackdropContext);
  return useMemo(() => {
    if (context === null) {
      return {};
    }
    const { activeTokens, config } = context;
    const behind = backdrop ?? activeTokens.canvas;
    return {
      ...TonalFillResolver.buildCssVars(activeTokens, behind, config.color.contrast),
      [BackdropColorResolver.CSS_VAR]: behind,
    };
  }, [context, backdrop]);
}
