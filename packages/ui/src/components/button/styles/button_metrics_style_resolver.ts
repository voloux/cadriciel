import { BaseStyleResolver } from "@voloux/ui/core";

import { ComponentTokenOverrideResolver } from "../../../shared/index.js";

import type { ButtonMetrics } from "../types/button_metrics.js";
import type { ButtonMetricsInput } from "../types/button_metrics_input.js";
import type { ButtonSize } from "../types/button_size.js";

export class ButtonMetricsStyleResolver extends BaseStyleResolver<
  ButtonMetricsInput,
  ButtonMetrics
> {
  static readonly #HORIZONTAL_PADDING_KEY: Record<ButtonSize, string> = {
    xs: "2",
    sm: "2.5",
    md: "3.5",
    lg: "4",
    xl: "5",
  };

  static readonly #HORIZONTAL_PADDING_FALLBACK: Record<ButtonSize, number> = {
    xs: 8,
    sm: 10,
    md: 14,
    lg: 16,
    xl: 20,
  };

  static readonly #CONTROL_FONT_SIZE_BY_SIZE: Record<ButtonSize, number> = {
    xs: 12,
    sm: 13,
    md: 14,
    lg: 15,
    xl: 16,
  };

  static readonly #ICON_SIZE_BY_SIZE: Record<ButtonSize, number> = {
    xs: 14,
    sm: 15,
    md: 16,
    lg: 18,
    xl: 20,
  };

  static readonly #GAP_KEY: Record<ButtonSize, string> = {
    xs: "1",
    sm: "1.5",
    md: "2",
    lg: "2",
    xl: "2.5",
  };

  static readonly #GAP_FALLBACK: Record<ButtonSize, number> = {
    xs: 4,
    sm: 6,
    md: 8,
    lg: 8,
    xl: 10,
  };

  static resolve(input: ButtonMetricsInput): ButtonMetrics {
    const { tokens, size, baseSize = 16 } = input;
    const typo = tokens.typography[size];
    const height = tokens.controlHeights[size];
    const scale = baseSize / 16;
    const fontSize =
      Math.round(ButtonMetricsStyleResolver.#CONTROL_FONT_SIZE_BY_SIZE[size] * scale * 100) / 100;
    const lineHeight = Math.round(fontSize * 1.4);

    return {
      height,
      paddingInline:
        tokens.spacing[ButtonMetricsStyleResolver.#HORIZONTAL_PADDING_KEY[size]] ??
        ButtonMetricsStyleResolver.#HORIZONTAL_PADDING_FALLBACK[size],
      fontSize,
      lineHeight,
      letterSpacing: typo.letterSpacing,
      gap:
        tokens.spacing[ButtonMetricsStyleResolver.#GAP_KEY[size]] ??
        ButtonMetricsStyleResolver.#GAP_FALLBACK[size],
      iconSize: ButtonMetricsStyleResolver.#ICON_SIZE_BY_SIZE[size],
      radius: ButtonMetricsStyleResolver.#resolveRadius(input),
    };
  }

  /** An explicit `shape` is exact; otherwise the configured shape and button radius apply. */
  static #resolveRadius({ tokens, size, shape }: ButtonMetricsInput): number {
    const { button } = tokens.config.defaults;
    const resolvedShape = shape ?? button.shape;
    let radius = tokens.radii.md;
    if (resolvedShape === "pill") {
      radius = tokens.radii.full;
    } else if (resolvedShape === "sharp") {
      radius = 0;
    } else if (size === "xs" || size === "sm") {
      radius = tokens.radii.sm;
    } else if (size === "lg" || size === "xl") {
      radius = tokens.radii.lg;
    }
    return shape === undefined
      ? ComponentTokenOverrideResolver.resolveRadius(tokens, "buttonRadius", radius)
      : radius;
  }

  resolve(input: ButtonMetricsInput): ButtonMetrics {
    return ButtonMetricsStyleResolver.resolve(input);
  }
}
