import { FocusRingShadowResolver, SurfaceRecipeController } from "@voloux/ui/surface";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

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

  /**
   * How the backdrop around the panel of a dialog appears and leaves. A panel of glass blurs only
   * what is inside of the nearest translucent box, so the color of the backdrop fades around it,
   * and not the backdrop. A backdrop with a blur of its own hides the page from the panel anyway.
   */
  static resolveBackdropAnimation(options: {
    readonly tokens: CompiledTokenSet;
    readonly scheme: "light" | "dark";
    readonly backdropBlur: boolean;
    readonly reducedTransparency: boolean;
    readonly isExiting: boolean;
  }): string {
    const { tokens, scheme, reducedTransparency } = options;
    const isPanelGlass =
      SurfaceRecipeController.resolve(tokens, {
        emphasis: "soft",
        reducedTransparency,
        scheme,
        state: "rest",
        tier: "overlay",
        tone: "neutral",
      }).backdropBlur > 0;
    const name = isPanelGlass && !options.backdropBlur ? "vx-backdrop" : "vx-fade";
    return options.isExiting
      ? `${name}-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards`
      : `${name}-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)`;
  }

  static resolveFocusRingShadow(
    focusRing: ResolvedVolouxConfig["interaction"]["focusRing"],
    schemeTokens: SchemeTokenSet,
  ): string {
    return FocusRingShadowResolver.resolve(focusRing, schemeTokens);
  }

  /** For a control that takes the style of an app: its ring stays in front of a given shadow. */
  static layerFocusRing(ring: string | undefined, given: string | undefined): string | undefined {
    return FocusRingShadowResolver.layer(ring, given);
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
