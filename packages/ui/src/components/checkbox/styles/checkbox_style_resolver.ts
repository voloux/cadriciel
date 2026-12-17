import type { CheckboxSize } from "../types/checkbox_size.js";

export class CheckboxStyleResolver {
  static readonly #INDICATOR_SIZE_BY_SIZE: Readonly<Record<CheckboxSize, number>> = {
    sm: 16,
    md: 20,
    lg: 24,
  };

  static readonly #ICON_SIZE_BY_SIZE: Readonly<Record<CheckboxSize, number>> = {
    sm: 11,
    md: 14,
    lg: 16,
  };

  static resolveMetrics(size: CheckboxSize): {
    readonly indicatorSize: number;
    readonly iconSize: number;
  } {
    return {
      indicatorSize: CheckboxStyleResolver.#INDICATOR_SIZE_BY_SIZE[size],
      iconSize: CheckboxStyleResolver.#ICON_SIZE_BY_SIZE[size],
    };
  }
}
