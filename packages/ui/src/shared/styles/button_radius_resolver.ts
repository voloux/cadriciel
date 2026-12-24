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
}
