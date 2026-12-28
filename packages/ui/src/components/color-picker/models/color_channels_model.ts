import { ColorSpaceController } from "@voloux/ui/tokens";

import { hsvToRgb } from "../utils/hsv_to_rgb.js";
import { parseHexToHsv } from "../utils/parse_hex_to_hsv.js";

import type { OklchColor } from "@voloux/ui/tokens";

import type { ColorChannels } from "../types/color_channels.js";
import type { ColorHsv } from "../types/color_hsv.js";

/**
 * Finds out where the plane and the sliders stand for a color. Grey, white, and black tell no hue,
 * so the one that was chosen before stays.
 */
export class ColorChannelsModel {
  /** With less difference between red, green, and blue, rounding to hex decides about the hue. */
  static readonly #CLEAR_HUE_DIFFERENCE = 24 / 255;
  /** Rounding to hex changes the chroma by less than this. */
  static readonly #ROUNDED_CHROMA = 0.004;

  /** For a color that was typed, picked from the swatches, or set by the app. */
  static fromHex(hex: string, previous?: ColorChannels): ColorChannels {
    const oklch = ColorSpaceController.parseToOklch(hex);
    const hsv = parseHexToHsv(hex);
    if (hsv.s * hsv.v > 0) {
      return { oklch, chosenChroma: oklch.c, hsv, planeHue: hsv.h };
    }
    const hue = previous?.oklch.h ?? 0;
    const planeHue = previous?.planeHue ?? ColorChannelsModel.#toPlaneHue(hue);
    return {
      oklch: { ...oklch, c: 0, h: hue },
      chosenChroma: 0,
      hsv: { ...hsv, h: planeHue },
      planeHue,
    };
  }

  /** For a place in the plane. */
  static fromPlane(hsv: ColorHsv, previous: ColorChannels): ColorChannels {
    const rgb = hsvToRgb(hsv.h, hsv.s, hsv.v).map((channel) => channel.toFixed(4));
    const exact = ColorSpaceController.parseToOklch(`rgb(${rgb.join(", ")})`);
    const hasHue = exact.c > 0.00001;
    const oklch: OklchColor = {
      l: exact.l,
      c: hasHue ? exact.c : 0,
      h: hasHue ? exact.h : previous.oklch.h,
      alpha: previous.oklch.alpha,
    };
    return { oklch, chosenChroma: oklch.c, hsv, planeHue: hsv.h };
  }

  /** For the places of the sliders. `hex` is the closest color that can be shown. */
  static fromSliders(chosen: OklchColor, hex: string): ColorChannels {
    const shownChroma = ColorSpaceController.parseToOklch(hex).c;
    const isWeaker = chosen.c - shownChroma > ColorChannelsModel.#ROUNDED_CHROMA;
    const hsv = parseHexToHsv(hex);
    const planeHue =
      hsv.s * hsv.v >= ColorChannelsModel.#CLEAR_HUE_DIFFERENCE
        ? hsv.h
        : ColorChannelsModel.#toPlaneHue(chosen.h);
    return {
      oklch: { ...chosen, c: isWeaker ? shownChroma : chosen.c },
      chosenChroma: chosen.c,
      hsv: { ...hsv, h: planeHue },
      planeHue,
    };
  }

  static #toPlaneHue(hue: number): number {
    const strong = ColorSpaceController.oklchToSrgbHex({ l: 0.7, c: 0.15, h: hue, alpha: 1 });
    return parseHexToHsv(strong).h;
  }
}
