import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { HighlightStyleInput } from "../types/highlight_style_input.js";
import type { HighlightStyles } from "../types/highlight_styles.js";

export class HighlightStyleResolver extends BaseStyleResolver<
  HighlightStyleInput,
  HighlightStyles
> {
  static resolveMarkStyle(
    tokens: CompiledTokenSet,
    scheme: "light" | "dark",
    options: { readonly tone: SemanticTone; readonly active: boolean },
  ): PrimitiveStyle {
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const ramp = schemeTokens.ramps[options.tone];
    const transition =
      "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";

    if (options.active) {
      return {
        display: "inline",
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
        backgroundColor: ramp.step9,
        color: ramp.onSolid,
        borderRadius: tokens.radii.xs,
        paddingInline: 2,
        fontWeight: FontWeightStyleResolver.resolve(tokens.config.typography.weights.semibold),
        boxShadow: `0 0 0 2px ${ramp.step6}`,
        transition,
      };
    }

    return {
      display: "inline",
      boxDecorationBreak: "clone",
      WebkitBoxDecorationBreak: "clone",
      backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium", options.tone),
      color: ramp.step12,
      borderRadius: tokens.radii.xs,
      paddingInline: 2,
      transition,
    };
  }

  static resolve(input: HighlightStyleInput): HighlightStyles {
    const { tokens, scheme, tone, reducedMotion } = input;
    const activeBase = HighlightStyleResolver.resolveMarkStyle(tokens, scheme, {
      tone,
      active: true,
    });
    const inactiveBase = HighlightStyleResolver.resolveMarkStyle(tokens, scheme, {
      tone,
      active: false,
    });

    const activeStyle: PrimitiveStyle = reducedMotion
      ? { ...activeBase, transition: undefined }
      : {
          ...activeBase,
          animation:
            "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both",
        };

    const inactiveStyle: PrimitiveStyle = reducedMotion
      ? { ...inactiveBase, transition: undefined }
      : inactiveBase;

    return { activeStyle, inactiveStyle };
  }

  resolve(input: HighlightStyleInput): HighlightStyles {
    return HighlightStyleResolver.resolve(input);
  }
}
