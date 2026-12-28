import { ComponentTokenOverrideResolver } from "./component_token_override_resolver.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { RadiusStep } from "../types/radius_step.js";

/**
 * Corner radius for the buttons that components draw themselves, so they follow
 * `defaults.button.shape` and `defaults.tokens.buttonRadius` like `Button` does. Pass the step a
 * rounded button of that size uses, for example `"sm"` for a compact action inside a toast.
 */
export class ButtonRadiusResolver {
  static resolve(tokens: CompiledTokenSet, step: RadiusStep = "md"): number {
    const { button, tokens: overrides } = tokens.config.defaults;
    if (overrides.buttonRadius === undefined && button.shape !== "rounded") {
      return button.shape === "pill" ? tokens.radii.full : 0;
    }
    return ComponentTokenOverrideResolver.resolvePartRadius(tokens, "buttonRadius", step);
  }

  /**
   * Corner radius of a button that is round by design, such as the arrows of a carousel: round,
   * unless the brand asks for sharp buttons or for an exact radius.
   */
  static resolveRound(tokens: CompiledTokenSet, step: RadiusStep = "md"): number {
    const { button, tokens: overrides } = tokens.config.defaults;
    return overrides.buttonRadius === undefined && button.shape !== "sharp"
      ? tokens.radii.full
      : ButtonRadiusResolver.resolve(tokens, step);
  }

  /**
   * Corner radius of a `Button` of this size. An explicit `shape` is exact; otherwise the
   * configured shape and button radius apply.
   */
  static resolveForSize(
    tokens: CompiledTokenSet,
    size: RadiusStep,
    shape?: "rounded" | "pill" | "sharp",
  ): number {
    const resolvedShape = shape ?? tokens.config.defaults.button.shape;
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
}
