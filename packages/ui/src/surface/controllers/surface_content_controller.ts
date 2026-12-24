import { ConfigController } from "@voloux/ui/config";
import { ColorSpaceController, ContrastGuardModel } from "@voloux/ui/tokens";

import type { CSSProperties } from "react";

import type { CompiledTokenSet, SchemeTokenSet, SemanticTone, TonalRamp } from "@voloux/ui/tokens";

import type { SurfaceContentInput } from "../types/surface_content_input.js";
import type { VolouxContextValue } from "../types/voloux_context_value.js";

/**
 * Resolves the theme that content placed _on_ a surface should use.
 *
 * Page-level tokens are only readable on page-level fills. On a solid or inverted surface the same
 * foreground, muted ink, borders, and focus ring can disappear, so those surfaces hand their
 * children a derived context whose scheme and tokens are resolved against the surface's own fill.
 * Every component reads its colors from that context, so any content adapts without extra props.
 */
export class SurfaceContentController {
  static readonly #TONES: readonly SemanticTone[] = [
    "brand",
    "secondary",
    "accent",
    "success",
    "warning",
    "danger",
    "info",
  ];

  /** Ink opacity of neutral steps 1–8 when layered over a colored fill. */
  static readonly #NEUTRAL_LAYER_ALPHAS = [0.04, 0.07, 0.11, 0.15, 0.2, 0.28, 0.38, 0.52] as const;

  static readonly #derived = new WeakMap<VolouxContextValue, Map<string, VolouxContextValue>>();
  static readonly #origins = new WeakMap<VolouxContextValue, VolouxContextValue>();

  /** Whether the surface paints a fill that page-level tokens are not designed for. */
  static needsContentTheme(input: SurfaceContentInput): boolean {
    const emphasis = input.emphasis ?? "soft";
    if (emphasis === "solid") {
      return true;
    }
    return (
      input.tier === "inverted" &&
      emphasis !== "ghost" &&
      (emphasis !== "soft" || (input.tone ?? "neutral") === "neutral")
    );
  }

  /** Returns the context for the surface's children: `context` itself when no change is needed. */
  static resolveContext(
    context: VolouxContextValue,
    input: SurfaceContentInput,
  ): VolouxContextValue {
    if (input.fill !== undefined) {
      return SurfaceContentController.#resolveFillContext(context, input.fill);
    }
    if (!SurfaceContentController.needsContentTheme(input)) {
      return context;
    }
    const isSolid = input.emphasis === "solid";
    const tone = input.tone ?? "neutral";
    return SurfaceContentController.#cached(context, isSolid ? `solid:${tone}` : "inverted", () => {
      const ramp = context.activeTokens.ramps[isSolid ? tone : "neutral"];
      return SurfaceContentController.#deriveContext(
        context,
        isSolid ? ramp.step9 : ramp.step12,
        isSolid ? ramp.onSolid : ramp.step1,
      );
    });
  }

  /** Keeps the page theme on a configured fill unless its text colors would be hard to read there. */
  static #resolveFillContext(context: VolouxContextValue, fill: string): VolouxContextValue {
    if (!ConfigController.isValidColorInput(fill)) {
      return context;
    }
    return SurfaceContentController.#cached(context, `fill:${fill}`, () => {
      const { canvas, foreground, foregroundMuted, scheme } = context.activeTokens;
      const guard = new ContrastGuardModel(context.config.color.contrast);
      const opaqueFill = ColorSpaceController.compositeOver(fill, canvas);
      if ([foreground, foregroundMuted].every((ink) => guard.passes(ink, opaqueFill, "text"))) {
        return context;
      }
      // A fill of the opposite lightness (a dark card on a light page) uses the text color of the
      // other color scheme, not a page color that was shifted until it is barely readable.
      const opposite = context.tokens[scheme === "dark" ? "light" : "dark"].foreground;
      const ink =
        [foreground, opposite].find((item) => guard.passes(item, opaqueFill, "text")) ??
        guard.selectOnSolidForeground(opaqueFill);
      return SurfaceContentController.#deriveContext(context, opaqueFill, ink);
    });
  }

  static #cached(
    context: VolouxContextValue,
    key: string,
    create: () => VolouxContextValue,
  ): VolouxContextValue {
    let variants = SurfaceContentController.#derived.get(context);
    if (variants === undefined) {
      variants = new Map();
      SurfaceContentController.#derived.set(context, variants);
    }
    let derived = variants.get(key);
    if (derived === undefined) {
      derived = create();
      variants.set(key, derived);
    }
    return derived;
  }

  static #deriveContext(
    context: VolouxContextValue,
    fill: string,
    ink: string,
  ): VolouxContextValue {
    const content = SurfaceContentController.#buildContentTokens(context.tokens, fill, ink);
    const derived: VolouxContextValue = {
      ...context,
      scheme: content.scheme,
      activeTokens: content,
      tokens: { ...context.tokens, [content.scheme]: content },
    };
    SurfaceContentController.#origins.set(
      derived,
      SurfaceContentController.resolvePageContext(context),
    );
    return derived;
  }

  /**
   * Returns the provider-level context behind a derived one. Portaled overlays and nested providers
   * leave the surface they were declared in, so they start again from the page theme.
   */
  static resolvePageContext<TContext extends VolouxContextValue | null>(
    context: TContext,
  ): TContext | VolouxContextValue {
    return context === null ? context : (SurfaceContentController.#origins.get(context) ?? context);
  }

  /** CSS custom properties that stylesheet rules (placeholders, default focus outlines) rely on. */
  static buildCssVars(content: SchemeTokenSet): CSSProperties {
    const vars: Record<string, string> = {
      "--vx-canvas": content.canvas,
      "--vx-surface": content.surface,
      "--vx-surface-recessed": content.surfaceRecessed,
      "--vx-fg": content.foreground,
      "--vx-fg-muted": content.foregroundMuted,
      "--vx-border-subtle": content.borderSubtle,
      "--vx-border-strong": content.borderStrong,
      "--vx-focus-ring": content.focusRing,
    };
    return { colorScheme: content.scheme, ...vars };
  }

  static #buildContentTokens(tokens: CompiledTokenSet, fill: string, ink: string): SchemeTokenSet {
    const guard = new ContrastGuardModel(tokens.config.color.contrast);
    const inkIsLight = ColorSpaceController.parseToOklch(ink).l > 0.5;
    const base = inkIsLight ? tokens.dark : tokens.light;

    // Nested cards lift and nested fields sink relative to the fill, not to the page. The lift is
    // limited so the ink stays readable on it.
    const surface =
      (inkIsLight ? [0.1, 0.06, 0.03] : [0.45])
        .map((alpha) => SurfaceContentController.#mix("#ffffff", alpha, fill))
        .find((candidate) => guard.passes(ink, candidate, "text")) ?? fill;
    const surfaceRecessed = SurfaceContentController.#mix(
      "#000000",
      inkIsLight ? 0.18 : 0.06,
      fill,
    );
    // Secondary inks fade toward the main ink, never past it, so all text on the surface keeps the
    // same polarity.
    const readable = (color: string): string => {
      for (let step = 0; step < 10; step += 1) {
        const candidate = SurfaceContentController.#mix(ink, step / 10, color);
        if (
          [fill, surface, surfaceRecessed].every((item) => guard.passes(candidate, item, "text"))
        ) {
          return candidate;
        }
      }
      return ink;
    };
    const foregroundMuted = readable(SurfaceContentController.#mix(ink, 0.74, fill));

    // The inverse of the surface: an ink-colored fill labelled in the surface's own color.
    const inverse = {
      step9: ink,
      step10: SurfaceContentController.#mix(ink, 0.9, fill),
      onSolid: guard.resolveNearestReadable(ColorSpaceController.parseToOklch(fill), [ink]),
    };
    const steps = SurfaceContentController.#NEUTRAL_LAYER_ALPHAS.map((alpha) =>
      SurfaceContentController.#mix(ink, alpha, fill),
    );
    const neutral: TonalRamp = {
      step1: steps[0] ?? fill,
      step2: steps[1] ?? fill,
      step3: steps[2] ?? fill,
      step4: steps[3] ?? fill,
      step5: steps[4] ?? fill,
      step6: steps[5] ?? fill,
      step7: steps[6] ?? fill,
      step8: steps[7] ?? fill,
      ...inverse,
      step11: foregroundMuted,
      step12: ink,
    };

    const ramps: Record<SemanticTone, TonalRamp> = { ...base.ramps, neutral };
    for (const tone of SurfaceContentController.#TONES) {
      const ramp = base.ramps[tone];
      ramps[tone] = {
        ...ramp,
        // A nested fill of the surface's own color would vanish, so it uses the inverse instead (the
        // usual white call-to-action on a brand banner).
        ...(guard.computeWcagRatio(ramp.step9, fill) >= 1.5 ? {} : inverse),
        step11: readable(ramp.step11),
      };
    }

    const inkOklch = ColorSpaceController.parseToOklch(ink);
    return {
      ...base,
      canvas: fill,
      surface,
      surfaceRecessed,
      hasCustomSurface: true,
      hasCustomSurfaceRecessed: true,
      hasCustomBorder: true,
      foreground: ink,
      foregroundMuted,
      borderSubtle: ColorSpaceController.formatWithAlpha(inkOklch, 0.24),
      borderStrong: ColorSpaceController.formatWithAlpha(inkOklch, 0.55),
      focusRing: ink,
      ramps,
    };
  }

  /** Flattens `color` at the given opacity onto `backdrop`. */
  static #mix(color: string, alpha: number, backdrop: string): string {
    return ColorSpaceController.compositeOver(
      ColorSpaceController.formatWithAlpha(ColorSpaceController.parseToOklch(color), alpha),
      backdrop,
    );
  }
}
