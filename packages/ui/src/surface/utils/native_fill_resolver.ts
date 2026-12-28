import { ConfigController } from "@voloux/ui/config";
import { ColorSpaceController } from "@voloux/ui/tokens";

import type { ProviderTheme } from "../types/provider_theme.js";

/**
 * Translates configured fills for React Native, which does not paint `oklch()`. Such a card would
 * keep its default color there, while the text on it already follows the configured one.
 */
export class NativeFillResolver {
  static readonly #TOKENS = ["buttonBg", "cardBg", "inputBg"] as const;

  static resolve(fill: string | undefined): string | undefined {
    return fill !== undefined && ConfigController.isValidColorInput(fill)
      ? ColorSpaceController.oklchToSrgbHex(ColorSpaceController.parseToOklch(fill))
      : fill;
  }

  /** The theme with fills that React Native paints: the same one when it configures none. */
  static resolveTheme(theme: ProviderTheme): ProviderTheme {
    const configured = theme.config.defaults.tokens;
    if (NativeFillResolver.#TOKENS.every((token) => configured[token] === undefined)) {
      return theme;
    }
    const fills = Object.fromEntries(
      NativeFillResolver.#TOKENS.map((token) => [
        token,
        NativeFillResolver.resolve(configured[token]),
      ]),
    );
    const config = {
      ...theme.config,
      defaults: { ...theme.config.defaults, tokens: { ...configured, ...fills } },
    };
    return { ...theme, config, tokens: { ...theme.tokens, config } };
  }
}
