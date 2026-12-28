import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

/**
 * Text for counts, axis ticks, and country codes: one step below `xs`, so it grows and shrinks with
 * the brand's text size.
 */
export class MicroTextStyleResolver extends BaseStyleResolver<CompiledTokenSet, PrimitiveStyle> {
  static resolveFontSize(tokens: CompiledTokenSet): number {
    return Math.max(9, Math.round(tokens.typography.xs.fontSize * 0.84));
  }

  static resolveLineHeight(tokens: CompiledTokenSet): number {
    return MicroTextStyleResolver.resolveFontSize(tokens) + 2;
  }

  static resolve(tokens: CompiledTokenSet): PrimitiveStyle {
    return {
      fontSize: MicroTextStyleResolver.resolveFontSize(tokens),
      lineHeight: `${String(MicroTextStyleResolver.resolveLineHeight(tokens))}px`,
    };
  }

  /** The height of a pill that holds one line of this text. */
  static resolvePillHeight(tokens: CompiledTokenSet, minimumPx: number): number {
    return Math.max(minimumPx, MicroTextStyleResolver.resolveFontSize(tokens) + 6);
  }

  resolve(tokens: CompiledTokenSet): PrimitiveStyle {
    return MicroTextStyleResolver.resolve(tokens);
  }
}
