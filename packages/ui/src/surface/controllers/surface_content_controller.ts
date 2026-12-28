import { ConfigController } from "@voloux/ui/config";
import { ColorSpaceController, ContrastGuardModel, TonalFillResolver } from "@voloux/ui/tokens";

import { BackdropColorResolver } from "../utils/backdrop_color_resolver.js";
import { SurfaceRecipeController } from "./surface_recipe_controller.js";

import type { CSSProperties } from "react";

import type { InheritedTextStyle } from "@voloux/ui/core";
import type { CompiledTokenSet, SchemeTokenSet, SemanticTone, TonalRamp } from "@voloux/ui/tokens";

import type { SurfaceContentInput } from "../types/surface_content_input.js";
import type { VolouxContextValue } from "../types/voloux_context_value.js";

/**
 * Resolves the theme that content placed _on_ a surface should use.
 *
 * Page-level tokens are only readable on page-level fills. On a solid or inverted surface the same
 * foreground, muted ink, borders, and focus ring can disappear, so those surfaces hand their
 * children a derived context whose scheme and tokens are resolved against the surface's own fill.
 * Tinted and lifted surfaces keep the page theme, and only move the text colors that get too faint
 * on them. Every component reads its colors from that context, so any content adapts without extra
 * props.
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

  /** Opacity at which soft surfaces of a tone (chips, badges) tint a dark fill. */
  static readonly #SOFT_TONE_ALPHA = 0.16;

  /** A surface with an animated color asks for a new variant in every frame. */
  static readonly #MAX_VARIANTS = 256;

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
      return SurfaceContentController.#resolveTintedContext(context, input);
    }
    return input.emphasis === "solid"
      ? SurfaceContentController.#resolveSolidContext(context, input.tone ?? "neutral")
      : SurfaceContentController.#resolveInvertedContext(context, input);
  }

  static #resolveSolidContext(context: VolouxContextValue, tone: SemanticTone): VolouxContextValue {
    return SurfaceContentController.#cached(context, `solid:${tone}`, () => {
      const { step9, onSolid } = context.activeTokens.ramps[tone];
      return SurfaceContentController.#deriveContext(context, step9, onSolid);
    });
  }

  /** Inverted glass lets some of the page through, so its content follows the color that is seen. */
  static #resolveInvertedContext(
    context: VolouxContextValue,
    { emphasis = "soft", tone = "neutral", backdrop }: SurfaceContentInput,
  ): VolouxContextValue {
    const { activeTokens, reducedTransparency, scheme, tokens } = context;
    const { step1, step12 } = activeTokens.ramps.neutral;
    const behind = backdrop ?? activeTokens.canvas;
    return SurfaceContentController.#cached(context, `inverted:${emphasis}:${behind}`, () => {
      const { backgroundColor } = SurfaceRecipeController.resolve(tokens, {
        tier: "inverted",
        emphasis,
        tone,
        state: "rest",
        scheme,
        backdrop: behind,
        reducedTransparency,
      });
      return SurfaceContentController.#deriveContext(
        context,
        BackdropColorResolver.flatten(backgroundColor, behind),
        step1,
        step12,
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
      // other color scheme. On a saturated fill neither page color leaves room for highlights and
      // muted text, so it takes the same ink as a solid button of that color.
      const opposite = context.tokens[scheme === "dark" ? "light" : "dark"].foreground;
      const roomy = new ContrastGuardModel("high");
      const ink =
        [foreground, opposite].find((item) => roomy.passes(item, opaqueFill, "text")) ??
        guard.selectOnSolidForeground(opaqueFill);
      return SurfaceContentController.#deriveContext(context, opaqueFill, ink);
    });
  }

  /**
   * Text colors are chosen for the page, its cards, and its fields. The tint of a tone comes on top
   * of the lift of a tier, and the pointer strengthens both, so muted and toned text of the page
   * can be too faint there. Only these inks move, as far as they have to, and everything else stays
   * as on the page.
   */
  static #resolveTintedContext(
    context: VolouxContextValue,
    input: SurfaceContentInput,
  ): VolouxContextValue {
    const { tier = "base", emphasis = "soft", tone = "neutral", selected = false } = input;
    if (emphasis === "ghost" || tier === "canvas") {
      return context;
    }
    const { activeTokens, config, reducedTransparency, scheme, tokens } = context;
    const backdrop = input.backdrop ?? activeTokens.canvas;
    const state = selected ? "selected" : "rest";
    const key = ["tinted", tier, emphasis, tone, state, backdrop].join(":");
    return SurfaceContentController.#cached(context, key, () => {
      const fills = ([state, "hover"] as const).map((shown) =>
        BackdropColorResolver.flatten(
          SurfaceRecipeController.resolve(tokens, {
            tier,
            emphasis,
            tone,
            state: shown,
            scheme,
            backdrop,
            reducedTransparency,
          }).backgroundColor,
          backdrop,
        ),
      );
      const guard = new ContrastGuardModel(config.color.contrast);
      const { foreground, foregroundMuted, ramps } = activeTokens;
      const inks = [
        foreground,
        foregroundMuted,
        ...Object.values(ramps).flatMap(({ step11, step12 }) => [step11, step12]),
      ];
      if (inks.every((ink) => fills.every((fill) => guard.passes(ink, fill, "text")))) {
        return context;
      }
      const nearest = (ink: string): string =>
        guard.resolveNearestReadable(ColorSpaceController.parseToOklch(ink), fills);
      const [fill = backdrop] = fills;
      const main = guard.passes(foreground, fill, "text") ? foreground : nearest(foreground);
      const isMainLighter = SurfaceContentController.#isLighter(main, fill);
      const fit = (ink: string): string => {
        const fitted = nearest(ink);
        return SurfaceContentController.#isLighter(fitted, fill) === isMainLighter &&
          fills.every((item) => guard.passes(fitted, item, "text"))
          ? fitted
          : SurfaceContentController.#fadeInto(main, ink, fills, guard);
      };
      const fittedRamps = { ...ramps };
      for (const item of ["neutral", ...SurfaceContentController.#TONES] as const) {
        const { step11, step12 } = ramps[item];
        fittedRamps[item] = { ...ramps[item], step11: fit(step11), step12: fit(step12) };
      }
      return SurfaceContentController.#createContext(context, {
        ...activeTokens,
        foreground: main,
        foregroundMuted: fit(foregroundMuted),
        ramps: fittedRamps,
      });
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
      const [oldestKey] = variants.keys();
      if (variants.size >= SurfaceContentController.#MAX_VARIANTS && oldestKey !== undefined) {
        variants.delete(oldestKey);
      }
      variants.set(key, derived);
    }
    return derived;
  }

  /** `ownColor` is the color of a translucent surface without what shows through it. */
  static #deriveContext(
    context: VolouxContextValue,
    fill: string,
    ink: string,
    ownColor: string = fill,
  ): VolouxContextValue {
    return SurfaceContentController.#createContext(
      context,
      SurfaceContentController.#buildContentTokens(context.tokens, fill, ink, ownColor),
    );
  }

  static #createContext(context: VolouxContextValue, content: SchemeTokenSet): VolouxContextValue {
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

  /**
   * The text style of content that stands on the page itself. React Native has no cascade to take
   * it from.
   */
  static resolvePageTextStyle({
    config,
    activeTokens,
  }: Pick<VolouxContextValue, "activeTokens" | "config">): InheritedTextStyle {
    const { typography } = config;
    return {
      color: activeTokens.foreground,
      fontFamily: typography.fontFamily[typography.roles.body].join(", "),
      fontSize: typography.baseSize,
      fontWeight: typography.weights.regular,
    };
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

  static #buildContentTokens(
    tokens: CompiledTokenSet,
    fill: string,
    ink: string,
    ownColor: string,
  ): SchemeTokenSet {
    const guard = new ContrastGuardModel(tokens.config.color.contrast);
    const inkIsLight = ColorSpaceController.parseToOklch(ink).l > 0.5;
    const base = inkIsLight ? tokens.dark : tokens.light;

    // Nested cards lift and nested fields sink relative to the fill, not to the page. The lift is
    // limited so the ink stays readable on it. Where that leaves none, the card gets darker instead.
    const surface =
      (inkIsLight ? [0.1, 0.06, 0.03] : [0.45])
        .map((alpha) => SurfaceContentController.#mix("#ffffff", alpha, fill))
        .find((candidate) => guard.passes(ink, candidate, "text")) ??
      SurfaceContentController.#mix("#000000", 0.1, fill);
    const surfaceRecessed = SurfaceContentController.#mix(
      "#000000",
      inkIsLight ? 0.18 : 0.06,
      fill,
    );
    const readable = (color: string, ...layers: readonly string[]): string =>
      SurfaceContentController.#fadeInto(
        ink,
        color,
        [fill, surface, surfaceRecessed, ...layers],
        guard,
      );
    // Quiet fills step toward the ink like the grays of a page, or away from it where even a chip
    // (step 3) would not carry the ink. Lines always step toward it.
    const alphas = SurfaceContentController.#NEUTRAL_LAYER_ALPHAS;
    const chipFill = SurfaceContentController.#mix(ink, alphas[2], fill);
    const awayFromInk = inkIsLight ? "#000000" : "#ffffff";
    const layer = guard.passes(ink, chipFill, "text") ? ink : awayFromInk;
    const steps = alphas.map((alpha, index) =>
      SurfaceContentController.#mix(index <= 4 ? layer : ink, alpha, fill),
    );
    const step3 = steps[2] ?? fill;
    const foregroundMuted = readable(SurfaceContentController.#mix(ink, 0.74, fill), step3);

    // The inverse of the surface: an ink-colored fill labelled in the surface's own color.
    const inverse = {
      step9: ink,
      step10: SurfaceContentController.#mix(ink, 0.9, fill),
      onSolid: guard.resolveNearestReadable(ColorSpaceController.parseToOklch(fill), [ink]),
    };
    const neutral: TonalRamp = {
      step1: steps[0] ?? fill,
      step2: steps[1] ?? fill,
      step3,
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
      // A nested fill of the surface's own color would vanish, so it uses the inverse instead (the
      // usual white call-to-action on a brand banner).
      const isDistinct =
        guard.computeWcagRatio(ramp.step9, ownColor) >= 1.5 &&
        TonalFillResolver.isVisibleOn(ramp.step9, fill);
      const solid = isDistinct ? ramp : inverse;
      const softLayer = SurfaceContentController.#mix(
        solid.step9,
        SurfaceContentController.#SOFT_TONE_ALPHA,
        fill,
      );
      ramps[tone] = {
        ...ramp,
        step9: solid.step9,
        step10: solid.step10,
        onSolid: solid.onSolid,
        step11: readable(ramp.step11, softLayer),
        step12: readable(ramp.step12, softLayer),
      };
    }

    const inkOklch = ColorSpaceController.parseToOklch(ink);
    const borderStrong = ColorSpaceController.formatWithAlpha(inkOklch, 0.55);
    // `prefers-contrast: more` turns the subtle borders of the page into strong ones.
    const isBorderPromoted =
      tokens.config.color.contrast !== "standard" && base.borderSubtle === base.borderStrong;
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
      borderSubtle: isBorderPromoted
        ? borderStrong
        : ColorSpaceController.formatWithAlpha(inkOklch, 0.24),
      borderStrong,
      focusRing: ink,
      ramps,
    };
  }

  /**
   * `color`, faded toward the main ink until it is readable on every fill. It never goes past that
   * ink, so that all text on a surface is either lighter or darker than the surface.
   */
  static #fadeInto(
    ink: string,
    color: string,
    fills: readonly string[],
    guard: ContrastGuardModel,
  ): string {
    for (let step = 0; step < 10; step += 1) {
      const candidate = SurfaceContentController.#mix(ink, step / 10, color);
      if (fills.every((fill) => guard.passes(candidate, fill, "text"))) {
        return candidate;
      }
    }
    return ink;
  }

  static #isLighter(color: string, other: string): boolean {
    return ColorSpaceController.parseToOklch(color).l > ColorSpaceController.parseToOklch(other).l;
  }

  /** Flattens `color` at the given opacity onto `backdrop`. */
  static #mix(color: string, alpha: number, backdrop: string): string {
    return ColorSpaceController.compositeOver(
      ColorSpaceController.formatWithAlpha(ColorSpaceController.parseToOklch(color), alpha),
      backdrop,
    );
  }
}
