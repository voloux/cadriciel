import { useContext, useMemo } from "react";

import { FloatingPositionController } from "@voloux/ui/core";
import { useViewport } from "@voloux/ui/primitives";
import { VolouxContext } from "@voloux/ui/surface";

import type { FloatingPositionResult } from "@voloux/ui/core";

import type { FloatingPositionHookOptions } from "../shared/types/floating_position_hook_options.js";
import type { FloatingPositionHookResult } from "../shared/types/floating_position_hook_result.js";

export function useFloatingPosition(
  options: FloatingPositionHookOptions,
): FloatingPositionHookResult {
  const {
    open,
    anchorRect,
    floatingRect,
    placement = "bottom",
    anchorName,
    offset,
    padding,
  } = options;
  const viewport = useViewport();
  const volouxCtx = useContext(VolouxContext);
  const direction = options.direction ?? volouxCtx?.direction ?? "ltr";
  const anchorMode = volouxCtx?.config.layout.anchorPositioning ?? "auto";

  return useMemo((): FloatingPositionHookResult => {
    const result: FloatingPositionResult = !open
      ? {
          x: 0,
          y: 0,
          placement,
          side: "bottom",
          align: "center",
          flipped: false,
          shifted: false,
          arrowX: null,
          arrowY: null,
          availableWidth: viewport.width > 0 ? viewport.width : 1024,
          availableHeight: viewport.height > 0 ? viewport.height : 768,
          anchorWidth: Math.max(0, Math.round(anchorRect.width)),
          transformOrigin: "center top",
        }
      : FloatingPositionController.computeFloatingPosition({
          anchor: anchorRect,
          floating: { width: floatingRect.width, height: floatingRect.height },
          viewport: {
            width: viewport.width > 0 ? viewport.width : 1024,
            height: viewport.height > 0 ? viewport.height : 768,
          },
          placement,
          direction,
          offset,
          padding,
        });

    const floatingCssVars: Record<string, string> = {
      "--available-width": `${String(result.availableWidth)}px`,
      "--available-height": `${String(result.availableHeight)}px`,
      "--anchor-width": `${String(result.anchorWidth)}px`,
      "--transform-origin": result.transformOrigin,
    };

    const floatingDataAttributes: Record<string, string> = {
      "data-side": result.side,
      "data-align": result.align,
    };

    const useCssAnchor =
      anchorMode !== "js-only" && anchorName !== undefined && anchorName.length > 0;
    const normalizedAnchorName =
      useCssAnchor && !anchorName.startsWith("--") ? `--${anchorName}` : anchorName;

    return {
      ...result,
      floatingCssVars,
      floatingDataAttributes,
      anchorStyle:
        useCssAnchor && normalizedAnchorName !== undefined
          ? { anchorName: normalizedAnchorName }
          : undefined,
      floatingAnchorStyle:
        useCssAnchor && normalizedAnchorName !== undefined
          ? {
              positionAnchor: normalizedAnchorName,
              positionTryFallbacks: "flip-block, flip-inline",
            }
          : undefined,
    };
  }, [
    open,
    anchorRect,
    floatingRect.width,
    floatingRect.height,
    viewport.width,
    viewport.height,
    placement,
    direction,
    offset,
    padding,
    anchorMode,
    anchorName,
  ]);
}
