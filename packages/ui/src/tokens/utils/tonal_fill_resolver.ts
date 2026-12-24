import { ContrastGuardModel } from "../models/contrast_guard_model.js";
import { OklchColorModel } from "../models/oklch_color_model.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { OklchColor } from "../types/oklch_color.js";
import type { SchemeTokenSet } from "../types/scheme_token_set.js";
import type { SemanticTone } from "../types/semantic_tone.js";
import type { TonalFillLevel } from "../types/tonal_fill_level.js";
import type { TonalFillTone } from "../types/tonal_fill_tone.js";
import type { TonalFills } from "../types/tonal_fills.js";
import type { TonalRamp } from "../types/tonal_ramp.js";

/**
 * Fills for the quiet shapes drawn on a surface: chips, bubbles, placeholders, count badges, the
 * hover state of plain buttons, and the tint of selected rows.
 *
 * Cards and quiet shapes come from the same neutral ramp, so a chip can have exactly the color of
 * the card it sits on. Every surface therefore publishes fills that stand out from its own color:
 * the ramp's steps where those are visible, and shades of the surface itself where they are not.
 * Grays also take the surface's tint, so a chip on a cream page does not look blue.
 */
export class TonalFillResolver {
  static readonly CSS_VARS: Readonly<
    Record<TonalFillTone, Readonly<Record<TonalFillLevel, `--vx-${string}`>>>
  > = {
    neutral: { subtle: "--vx-fill-subtle", medium: "--vx-fill-medium", strong: "--vx-fill-strong" },
    brand: {
      subtle: "--vx-fill-brand-subtle",
      medium: "--vx-fill-brand-medium",
      strong: "--vx-fill-brand-strong",
    },
  };

  /** Contrast from which a borderless shape is told apart from the color around it. */
  static readonly #VISIBLE_RATIO = 1.08;
  static readonly #RAMP_STEPS = { subtle: "step3", medium: "step4", strong: "step5" } as const;
  /** Lightness distance from the surface, and the share of the remaining range it may use up. */
  static readonly #SHIFTS: Readonly<Record<TonalFillLevel, readonly [number, number]>> = {
    subtle: [0.045, 0.6],
    medium: [0.075, 0.8],
    strong: [0.105, 1],
  };
  /** OKLab distance from which a hue alone makes a shape visible, whatever its lightness. */
  static readonly #VISIBLE_HUE_DISTANCE = 0.03;
  /** OKLab distance in hue and chroma from which a gray looks tinted next to another. */
  static readonly #TINT_TOLERANCE = 0.015;
  /** Chroma below which a surface counts as plain white, gray, or black. */
  static readonly #UNTINTED_CHROMA = 0.004;
  /** Chroma from which the steps of a ramp are a color of their own instead of a gray. */
  static readonly #COLORFUL_CHROMA = 0.016;
  static readonly #resolved = new WeakMap<SchemeTokenSet, Map<string, TonalFills>>();

  /** Whether a borderless shape shows on an opaque color, by its lightness or by its hue. */
  static isVisibleOn(fill: string, backdrop: string): boolean {
    if (
      new ContrastGuardModel().computeWcagRatio(fill, backdrop) >= TonalFillResolver.#VISIBLE_RATIO
    ) {
      return true;
    }
    const shape = OklchColorModel.parseToOklch(fill);
    return (
      shape.c >= TonalFillResolver.#COLORFUL_CHROMA &&
      OklchColorModel.computeDeltaE(shape, OklchColorModel.parseToOklch(backdrop)) >=
        TonalFillResolver.#VISIBLE_HUE_DISTANCE
    );
  }

  /** Fill of a shape, following the surface it ends up on. */
  static resolve(
    schemeTokens: Pick<SchemeTokenSet, "ramps">,
    level: TonalFillLevel = "subtle",
    tone: SemanticTone = "neutral",
  ): string {
    const step = schemeTokens.ramps[tone][TonalFillResolver.#RAMP_STEPS[level]];
    return tone === "neutral" || tone === "brand"
      ? `var(${TonalFillResolver.CSS_VARS[tone][level]}, ${step})`
      : step;
  }

  /** The three fills of a tone for shapes on `backdrop`, an opaque color. */
  static resolveOn(
    schemeTokens: SchemeTokenSet,
    backdrop: string,
    contrast: ResolvedVolouxConfig["color"]["contrast"],
    tone: TonalFillTone = "neutral",
  ): TonalFills {
    let byBackdrop = TonalFillResolver.#resolved.get(schemeTokens);
    if (byBackdrop === undefined) {
      byBackdrop = new Map();
      TonalFillResolver.#resolved.set(schemeTokens, byBackdrop);
    }
    const key = `${tone} ${backdrop}`;
    let fills = byBackdrop.get(key);
    if (fills === undefined) {
      fills = TonalFillResolver.#create(schemeTokens, backdrop, contrast, tone);
      byBackdrop.set(key, fills);
    }
    return fills;
  }

  /** Custom properties a surface of color `backdrop` publishes for its content. */
  static buildCssVars(
    schemeTokens: SchemeTokenSet,
    backdrop: string,
    contrast: ResolvedVolouxConfig["color"]["contrast"],
  ): Readonly<Record<string, string>> {
    const { neutral, brand } = TonalFillResolver.CSS_VARS;
    const gray = TonalFillResolver.resolveOn(schemeTokens, backdrop, contrast);
    const tint = TonalFillResolver.resolveOn(schemeTokens, backdrop, contrast, "brand");
    return {
      [neutral.subtle]: gray.subtle,
      [neutral.medium]: gray.medium,
      [neutral.strong]: gray.strong,
      [brand.subtle]: tint.subtle,
      [brand.medium]: tint.medium,
      [brand.strong]: tint.strong,
    };
  }

  static #create(
    schemeTokens: SchemeTokenSet,
    backdrop: string,
    contrast: ResolvedVolouxConfig["color"]["contrast"],
    tone: TonalFillTone,
  ): TonalFills {
    const ramp = schemeTokens.ramps[tone];
    const guard = new ContrastGuardModel(contrast);
    const behind = OklchColorModel.parseToOklch(backdrop);
    const isDark = schemeTokens.scheme === "dark";
    const first = OklchColorModel.parseToOklch(ramp.step3);
    // Highlights go darker on light surfaces and lighter on dark ones, so all three levels of a gray
    // have to be on that side of the surface. A color of its own shows on either side.
    const isAhead = isDark ? first.l > behind.l : first.l < behind.l;
    if (
      (isAhead || first.c >= TonalFillResolver.#COLORFUL_CHROMA) &&
      TonalFillResolver.isVisibleOn(ramp.step3, backdrop)
    ) {
      return TonalFillResolver.#fromRamp(ramp, first, behind);
    }

    const ink = tone === "neutral" ? schemeTokens.foregroundMuted : ramp.step11;
    const usual = TonalFillResolver.#shift(behind, ramp, isDark);
    if (guard.passes(ink, usual.subtle, "text")) {
      return usual;
    }
    // On a mid-tone surface the usual direction can bring the fill too close to the text color.
    const opposite = TonalFillResolver.#shift(behind, ramp, !isDark);
    return guard.passes(ink, opposite.subtle, "text") ? opposite : usual;
  }

  static #fromRamp(ramp: TonalRamp, first: OklchColor, surface: OklchColor): TonalFills {
    const { step3, step4, step5 } = ramp;
    const isAtHome =
      first.c >= TonalFillResolver.#COLORFUL_CHROMA ||
      surface.c < TonalFillResolver.#UNTINTED_CHROMA ||
      OklchColorModel.computeDeltaE({ ...first, l: surface.l }, surface) <=
        TonalFillResolver.#TINT_TOLERANCE;
    if (isAtHome) {
      return { subtle: step3, medium: step4, strong: step5 };
    }
    const retint = (gray: string): string =>
      OklchColorModel.oklchToSrgbHex({
        ...surface,
        l: OklchColorModel.parseToOklch(gray).l,
        alpha: 1,
      });
    return { subtle: retint(step3), medium: retint(step4), strong: retint(step5) };
  }

  static #shift(surface: OklchColor, ramp: TonalRamp, isLighter: boolean): TonalFills {
    // Colorful brands keep their hue. Grays follow the surface, or tint a plain white one.
    const own = OklchColorModel.parseToOklch(ramp.step4);
    const tint =
      own.c >= TonalFillResolver.#COLORFUL_CHROMA || surface.c < TonalFillResolver.#UNTINTED_CHROMA
        ? own
        : surface;
    const room = isLighter ? 1 - surface.l : surface.l;
    const shade = (level: TonalFillLevel): string => {
      const [distance, share] = TonalFillResolver.#SHIFTS[level];
      const amount = Math.min(distance, room * share);
      return OklchColorModel.oklchToSrgbHex({
        l: isLighter ? surface.l + amount : surface.l - amount,
        c: tint.c,
        h: tint.h,
        alpha: 1,
      });
    };
    return { subtle: shade("subtle"), medium: shade("medium"), strong: shade("strong") };
  }
}
