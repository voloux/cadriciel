import { TextScaleResolver } from "@voloux/ui/tokens";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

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

  /** The box is a little lower than a line of its label, whatever the size of the text. */
  static resolveMetrics(
    tokens: CompiledTokenSet,
    size: CheckboxSize,
  ): { readonly indicatorSize: number; readonly iconSize: number } {
    return {
      indicatorSize: TextScaleResolver.resolve(
        tokens,
        CheckboxStyleResolver.#INDICATOR_SIZE_BY_SIZE[size],
      ),
      iconSize: TextScaleResolver.resolve(tokens, CheckboxStyleResolver.#ICON_SIZE_BY_SIZE[size]),
    };
  }
}
