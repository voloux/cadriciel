import { ConfigController } from "@voloux/ui/config";
import { ColorSpaceController, ContrastGuardModel } from "@voloux/ui/tokens";

import { ComponentTokenOverrideResolver } from "./component_token_override_resolver.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ButtonFillInput } from "../types/button_fill_input.js";

/**
 * Applies `defaults.tokens.buttonBg`, the color of the brand's primary button.
 *
 * It replaces the fill of filled brand buttons only. A button with another tone (danger, success,
 * neutral) keeps its own color, because that color carries the meaning. The label uses a color that
 * is readable on the configured fill, and hovering or pressing still changes the shade.
 */
export class ButtonFillResolver {
  static readonly #STATE_LAYER: Partial<Record<ButtonFillInput["state"], number>> = {
    hover: 0.1,
    press: 0.18,
  };

  static resolve(input: ButtonFillInput): Pick<PrimitiveStyle, "backgroundColor" | "color"> {
    const { tokens, schemeTokens, emphasis, state } = input;
    const { button, tokens: overrides } = tokens.config.defaults;
    const fill = ComponentTokenOverrideResolver.resolveColorToken(overrides.buttonBg);
    const isFilled =
      emphasis === "solid" ||
      (emphasis === button.emphasis && emphasis !== "ghost" && emphasis !== "outline");
    if (fill === undefined || !isFilled || (input.hasExplicitTone && input.tone !== "brand")) {
      return {};
    }
    if (!ConfigController.isValidColorInput(fill)) {
      return { backgroundColor: fill };
    }

    const guard = new ContrastGuardModel(tokens.config.color.contrast);
    const restFill = ColorSpaceController.compositeOver(fill, schemeTokens.canvas);
    const brandLabel = schemeTokens.ramps.brand.onSolid;
    const color = guard.passes(brandLabel, restFill, "text")
      ? brandLabel
      : guard.selectOnSolidForeground(restFill);
    const layerAlpha = ButtonFillResolver.#STATE_LAYER[state];
    if (layerAlpha === undefined) {
      return { backgroundColor: fill, color };
    }
    // The state layer moves the fill away from the label color, so the label gains contrast. A fill
    // that is already close to black or white has to move the other way to change visibly.
    const fillLightness = ColorSpaceController.parseToOklch(restFill).l;
    const isInkLight = ColorSpaceController.parseToOklch(color).l > 0.5;
    const darkens = isInkLight ? fillLightness > 0.25 : fillLightness > 0.97;
    const layer = ColorSpaceController.formatWithAlpha(
      ColorSpaceController.parseToOklch(darkens ? "#000000" : "#ffffff"),
      layerAlpha,
    );
    return { backgroundColor: ColorSpaceController.compositeOver(layer, restFill), color };
  }
}
