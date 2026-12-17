import { useContext, useMemo, useState } from "react";

import { FloatingPositionController } from "@voloux/ui/core";
import { useViewport } from "@voloux/ui/primitives";
import { VolouxContext } from "@voloux/ui/surface";

import type { FloatingPositionResult } from "@voloux/ui/core";

import type { FloatingPositionHookOptions } from "../../shared/types/floating_position_hook_options.js";
import type { FloatingPositionHookResult } from "../../shared/types/floating_position_hook_result.js";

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
  const anchorMode = volouxCtx?.config.layout.anchorPositioning ?? "hybrid";

  const liveResult = useMemo<FloatingPositionResult | null>(() => {
    if (!open) {
      return null;
    }
    return FloatingPositionController.computeFloatingPosition({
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
  ]);

  const [lastOpenResult, setLastOpenResult] = useState<FloatingPositionResult | null>(null);
  if (
    liveResult !== null &&
    (lastOpenResult === null ||
      lastOpenResult.x !== liveResult.x ||
      lastOpenResult.y !== liveResult.y ||
      lastOpenResult.placement !== liveResult.placement ||
      lastOpenResult.side !== liveResult.side ||
      lastOpenResult.align !== liveResult.align ||
      lastOpenResult.arrowX !== liveResult.arrowX ||
      lastOpenResult.arrowY !== liveResult.arrowY)
  ) {
    setLastOpenResult(liveResult);
  }

  return useMemo((): FloatingPositionHookResult => {
    const [rawSide, rawAlign] = placement.split("-");
    let fallbackSide: FloatingPositionResult["side"] = "bottom";
    if (rawSide === "top" || rawSide === "bottom" || rawSide === "left" || rawSide === "right") {
      fallbackSide = rawSide;
    } else if (rawSide === "start") {
      fallbackSide = direction === "rtl" ? "right" : "left";
    } else if (rawSide === "end") {
      fallbackSide = direction === "rtl" ? "left" : "right";
    }
    const fallbackAlign: FloatingPositionResult["align"] =
      rawAlign === "start" || rawAlign === "end" ? rawAlign : "center";

    const result: FloatingPositionResult = liveResult ??
      lastOpenResult ?? {
        x: 0,
        y: 0,
        placement,
        side: fallbackSide,
        align: fallbackAlign,
        flipped: false,
        shifted: false,
        arrowX: null,
        arrowY: null,
        availableWidth: viewport.width > 0 ? viewport.width : 1024,
        availableHeight: viewport.height > 0 ? viewport.height : 768,
        anchorWidth: Math.max(0, Math.round(anchorRect.width)),
        transformOrigin: "center top",
      };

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
    liveResult,
    lastOpenResult,
    placement,
    direction,
    viewport.width,
    viewport.height,
    anchorRect.width,
    anchorMode,
    anchorName,
  ]);
}
