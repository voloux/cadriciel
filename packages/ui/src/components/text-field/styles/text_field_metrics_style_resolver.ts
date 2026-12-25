import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver } from "@voloux/ui/tokens";

import {
  ComponentTokenOverrideResolver,
  InputSurfaceStyleResolver,
} from "../../../shared/index.js";

import type { TextFieldMetrics } from "../types/text_field_metrics.js";
import type { TextFieldMetricsInput } from "../types/text_field_metrics_input.js";
import type { TextFieldSize } from "../types/text_field_size.js";

export class TextFieldMetricsStyleResolver extends BaseStyleResolver<
  TextFieldMetricsInput,
  TextFieldMetrics
> {
  static readonly #PADDING_KEY: Record<TextFieldSize, string> = { sm: "2.5", md: "3", lg: "3.5" };
  static readonly #PADDING_FALLBACK: Record<TextFieldSize, number> = { sm: 10, md: 12, lg: 14 };
  static readonly #INPUT_FONT_SIZE_BY_SIZE: Record<TextFieldSize, number> = {
    sm: 13,
    md: 14,
    lg: 15,
  };
  static readonly #ICON_SIZE_BY_SIZE: Record<TextFieldSize, number> = { sm: 14, md: 16, lg: 18 };

  static resolve(input: TextFieldMetricsInput): TextFieldMetrics {
    const { tokens, size, baseSize = 16, shape = "rounded", explicitShape = false } = input;
    const height = tokens.controlHeights[size];
    const scale = baseSize / 16;
    const fontSize =
      Math.round(TextFieldMetricsStyleResolver.#INPUT_FONT_SIZE_BY_SIZE[size] * scale * 100) / 100;
    const lineHeight = Math.round(fontSize * 1.4);

    let radius = tokens.radii.md;
    if (size === "sm") {
      radius = tokens.radii.sm;
    } else if (size === "lg") {
      radius = tokens.radii.lg;
    }

    if (shape === "pill" || shape === "sharp") {
      radius = InputSurfaceStyleResolver.resolveRadius(tokens, shape, false, explicitShape);
    } else if (!explicitShape) {
      radius = ComponentTokenOverrideResolver.parseRadiusToken(
        tokens.config.defaults.tokens.inputRadius,
        radius,
      );
    }

    return {
      height,
      paddingInline:
        tokens.spacing[TextFieldMetricsStyleResolver.#PADDING_KEY[size]] ??
        TextFieldMetricsStyleResolver.#PADDING_FALLBACK[size],
      fontSize,
      lineHeight,
      radius,
      gap: tokens.spacing["2"] ?? 8,
      iconSize: TextScaleResolver.resolve(
        tokens,
        TextFieldMetricsStyleResolver.#ICON_SIZE_BY_SIZE[size],
      ),
    };
  }

  resolve(input: TextFieldMetricsInput): TextFieldMetrics {
    return TextFieldMetricsStyleResolver.resolve(input);
  }
}
