import { FocusRingShadowResolver } from "@voloux/ui/surface";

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
    return FocusRingShadowResolver.resolve(focusRing, schemeTokens);
  }

  /** Ring for items inside a clipped or scrolling container, where an outer ring is cut off. */
  static resolveInsetFocusRingShadow(
    focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
    schemeTokens: SchemeTokenSet,
  ): string {
    return FocusRingShadowResolver.resolveInset(focusRing, schemeTokens);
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
