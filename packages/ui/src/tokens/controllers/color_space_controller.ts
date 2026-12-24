import { OklchColorModel } from "../models/oklch_color_model.js";

import type { OklchColor } from "../types/oklch_color.js";
import type { RgbColor } from "../types/rgb_color.js";

export class ColorSpaceController {
  static parseToOklch(input: string): OklchColor {
    return OklchColorModel.parseToOklch(input);
  }

  static oklchToRgb(color: OklchColor): RgbColor {
    return OklchColorModel.oklchToRgb(color);
  }

  static oklchToSrgbHex(color: OklchColor): string {
    return OklchColorModel.oklchToSrgbHex(color);
  }

  static formatWithAlpha(color: OklchColor, alpha: number): string {
    return OklchColorModel.formatWithAlpha(color, alpha);
  }

  static formatOklchCss(color: OklchColor): string {
    return OklchColorModel.formatOklchCss(color);
  }

  static oklchToDisplayP3Css(color: OklchColor): string {
    return OklchColorModel.oklchToDisplayP3Css(color);
  }

  static compositeOver(color: string, backdropHex: string): string {
    return OklchColorModel.compositeOver(color, backdropHex);
  }

  parseToOklch(input: string): OklchColor {
    return ColorSpaceController.parseToOklch(input);
  }

  oklchToRgb(color: OklchColor): RgbColor {
    return ColorSpaceController.oklchToRgb(color);
  }

  oklchToSrgbHex(color: OklchColor): string {
    return ColorSpaceController.oklchToSrgbHex(color);
  }

  formatWithAlpha(color: OklchColor, alpha: number): string {
    return ColorSpaceController.formatWithAlpha(color, alpha);
  }
}
