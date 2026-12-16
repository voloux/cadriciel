import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

export function resolveHighlightMarkStyle(
  tokens: CompiledTokenSet,
  scheme: "light" | "dark",
  options: { readonly tone: SemanticTone; readonly active: boolean },
): PrimitiveStyle {
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const ramp = schemeTokens.ramps[options.tone];

  if (options.active) {
    return {
      display: "inline",
      boxDecorationBreak: "clone",
      WebkitBoxDecorationBreak: "clone",
      backgroundColor: ramp.step9,
      color: ramp.onSolid,
      borderRadius: tokens.radii.xs,
      paddingInline: 2,
      fontWeight: resolveFontWeight(tokens.config.typography.weights.semibold),
      boxShadow: `0 0 0 2px ${ramp.step6}`,
      transition:
        "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
    };
  }

  return {
    display: "inline",
    boxDecorationBreak: "clone",
    WebkitBoxDecorationBreak: "clone",
    backgroundColor: ramp.step4,
    color: ramp.step12,
    borderRadius: tokens.radii.xs,
    paddingInline: 2,
    transition:
      "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
  };
}
