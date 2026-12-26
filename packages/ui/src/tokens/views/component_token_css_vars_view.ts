import { BaseView } from "../../core/mvc/index.js";
import { CornerRadiusResolver } from "../utils/corner_radius_resolver.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";

/**
 * Custom properties for `defaults.tokens`, so that the own CSS of an app can follow the components.
 * Radii are given in pixels, as the components draw them, because CSS has no radius without a
 * unit.
 */
export class ComponentTokenCssVarsView extends BaseView<
  CompiledTokenSet,
  Readonly<Record<string, string>>
> {
  static render(tokens: CompiledTokenSet): Readonly<Record<string, string>> {
    return new ComponentTokenCssVarsView().render(tokens);
  }

  render(tokens: CompiledTokenSet): Readonly<Record<string, string>> {
    const configured = tokens.config.defaults.tokens;
    const colors = {
      "--vx-comp-button-bg": configured.buttonBg,
      "--vx-comp-card-bg": configured.cardBg,
      "--vx-comp-input-bg": configured.inputBg,
    };
    const radii = {
      "--vx-comp-button-radius": configured.buttonRadius,
      "--vx-comp-card-radius": configured.cardRadius,
      "--vx-comp-input-radius": configured.inputRadius,
      "--vx-comp-modal-radius": configured.modalRadius,
      "--vx-comp-popover-radius": configured.popoverRadius,
      "--vx-comp-toast-radius": configured.toastRadius,
    };
    const vars: Record<string, string> = {};
    for (const [name, color] of Object.entries(colors)) {
      if (color !== undefined) {
        vars[name] = color;
      }
    }
    for (const [name, value] of Object.entries(radii)) {
      const radius = CornerRadiusResolver.parse(value);
      if (radius !== undefined) {
        vars[name] = `${radius}px`;
      }
    }
    return vars;
  }
}
