import { ColorSpaceController } from "@voloux/ui/tokens";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

export class SurfaceEffectsResolver {
  static resolveBackdropBlurStyle(options: {
    readonly scrim: string;
    readonly backdropBlur: boolean;
    readonly reducedTransparency: boolean;
    readonly blurPx?: number | undefined;
  }): PrimitiveStyle & { readonly WebkitBackdropFilter?: string | undefined } {
    if (!options.backdropBlur || options.reducedTransparency) {
      return { backgroundColor: options.scrim };
    }

    const blurPx = options.blurPx ?? 8;
    const blurValue = `blur(${String(blurPx)}px)`;

    return {
      backgroundColor: options.scrim,
      backdropFilter: blurValue,
      WebkitBackdropFilter: blurValue,
    };
  }

  static resolveFocusRingShadow(
    focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
    schemeTokens: SchemeTokenSet,
  ): string {
    const { width, offset, style } = focusRing;
    const ringColor = schemeTokens.focusRing;
    const canvasColor = schemeTokens.canvas;

    if (style === "glow") {
      const glowColor = ColorSpaceController.formatWithAlpha(
        ColorSpaceController.parseToOklch(ringColor),
        0.45,
      );
      const blurRadius = width * 4;
      if (offset > 0) {
        return `0 0 0 ${String(offset)}px ${canvasColor}, 0 0 0 ${String(offset + width)}px ${ringColor}, 0 0 ${String(blurRadius)}px ${glowColor}`;
      }
      return `0 0 0 ${String(width)}px ${ringColor}, 0 0 ${String(blurRadius)}px ${glowColor}`;
    }

    if (style === "double") {
      const innerGap = Math.max(offset, 0);
      const outerGap = offset > 0 ? offset : 1;
      const innerRingEnd = innerGap + width;
      const outerGapEnd = innerRingEnd + outerGap;
      const outerRingEnd = outerGapEnd + width;
      const layers: string[] = [];
      if (innerGap > 0) {
        layers.push(`0 0 0 ${String(innerGap)}px ${canvasColor}`);
      }
      layers.push(`0 0 0 ${String(innerRingEnd)}px ${ringColor}`);
      layers.push(`0 0 0 ${String(outerGapEnd)}px ${canvasColor}`);
      layers.push(`0 0 0 ${String(outerRingEnd)}px ${ringColor}`);
      return layers.join(", ");
    }

    if (offset > 0) {
      return `0 0 0 ${String(offset)}px ${canvasColor}, 0 0 0 ${String(offset + width)}px ${ringColor}`;
    }

    return `0 0 0 ${String(width)}px ${ringColor}`;
  }

  resolveBackdropBlurStyle(options: {
    readonly scrim: string;
    readonly backdropBlur: boolean;
    readonly reducedTransparency: boolean;
    readonly blurPx?: number | undefined;
  }): PrimitiveStyle & { readonly WebkitBackdropFilter?: string | undefined } {
    return SurfaceEffectsResolver.resolveBackdropBlurStyle(options);
  }

  resolveFocusRingShadow(
    focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
    schemeTokens: SchemeTokenSet,
  ): string {
    return SurfaceEffectsResolver.resolveFocusRingShadow(focusRing, schemeTokens);
  }
}
