import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

/** Borders and dividers that components draw themselves, so that they match the brand's frames. */
export class BorderStyleResolver {
  /** Width of a border or a divider: the configured one, and never less than a hairline. */
  static resolveWidth(tokens: CompiledTokenSet): number {
    return Math.max(1, tokens.config.surface.border.width);
  }

  /** Same width for a control of `size` pixels, thin enough to leave room for what is inside. */
  static resolveControlWidth(tokens: CompiledTokenSet, size: number): number {
    return Math.min(BorderStyleResolver.resolveWidth(tokens), Math.round(size * 0.15));
  }

  /**
   * Border width for the frame of a control of `size` pixels, such as a check box: `undefined`
   * keeps the width of the frame, unless it is too thick for a control this small.
   */
  static capFrameWidth(tokens: CompiledTokenSet, size: number): number | undefined {
    const largest = Math.round(size * 0.15);
    return tokens.config.surface.border.width > largest ? largest : undefined;
  }

  /** `color`, unless the brand draws every border in the color of its text. */
  static resolveColor(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
    color: string,
  ): string {
    return tokens.config.surface.border.colorMode === "foreground"
      ? schemeTokens.foreground
      : color;
  }

  /**
   * Color for the edge of an empty check box, radio button, or switch: the configured border color,
   * or `step` of the neutral ramp.
   */
  static resolveControlColor(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
    step: "step6" | "step7",
  ): string {
    const { borderStrong, ramps } = schemeTokens;
    const hasConfiguredColor = borderStrong !== ramps.neutral.step8;
    return BorderStyleResolver.resolveColor(
      tokens,
      schemeTokens,
      hasConfiguredColor ? borderStrong : ramps.neutral[step],
    );
  }

  /** Border of a small control inside a component, such as the copy button of a code block. */
  static resolve(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
    color: string,
  ): Pick<PrimitiveStyle, "borderColor" | "borderStyle" | "borderWidth"> {
    return {
      borderWidth: BorderStyleResolver.resolveWidth(tokens),
      borderStyle: "solid",
      borderColor: BorderStyleResolver.resolveColor(tokens, schemeTokens, color),
    };
  }

  /**
   * Border of a small button with a solid fill, such as the send button of a composer: none, unless
   * the brand outlines its shapes in the color of its text.
   */
  static resolveSolid(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): Pick<PrimitiveStyle, "borderColor" | "borderStyle" | "borderWidth"> {
    const { border } = tokens.config.surface;
    return border.colorMode === "foreground" && border.width > 0
      ? BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.foreground)
      : { borderWidth: 0 };
  }
}
