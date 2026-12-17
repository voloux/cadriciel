import { BaseStyleResolver } from "@voloux/ui/core";

import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { ButtonTextStyle } from "../types/button_text_style.js";
import type { ButtonTextStyleInput } from "../types/button_text_style_input.js";

/**
 * Label typography shared by every button-like control so they all follow
 * `config.defaults.button.fontWeight` / `textTransform` (falling back to
 * `config.typography.uiTransform`) exactly like `Button` does.
 */
export class ButtonTextStyleResolver extends BaseStyleResolver<
  ButtonTextStyleInput,
  ButtonTextStyle
> {
  static resolve(input: ButtonTextStyleInput): ButtonTextStyle {
    const { config, baseLetterSpacingEm } = input;
    const transform =
      config.defaults.button.textTransform !== "none"
        ? config.defaults.button.textTransform
        : config.typography.uiTransform;
    const isUppercase = transform === "uppercase";
    const letterSpacing = isUppercase
      ? Math.round((baseLetterSpacingEm + 0.04) * 1000) / 1000
      : baseLetterSpacingEm;

    return {
      fontWeight: FontWeightStyleResolver.resolve(
        config.typography.weights[config.defaults.button.fontWeight],
      ),
      textTransform: isUppercase ? "uppercase" : undefined,
      letterSpacing: `${String(letterSpacing)}em`,
    };
  }

  resolve(input: ButtonTextStyleInput): ButtonTextStyle {
    return ButtonTextStyleResolver.resolve(input);
  }
}
