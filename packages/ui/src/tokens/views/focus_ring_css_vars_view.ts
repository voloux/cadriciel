import { BaseView } from "../../core/mvc/index.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";

/**
 * Custom properties that carry `interaction.focusRing.style` into the stylesheet outline used by
 * pressables without a ring of their own. The solid style needs none of them.
 */
export class FocusRingCssVarsView extends BaseView<
  CompiledTokenSet,
  Readonly<Record<string, string>>
> {
  static readonly #DOUBLE_GAP_PX = 2;

  static render(tokens: CompiledTokenSet): Readonly<Record<string, string>> {
    return new FocusRingCssVarsView().render(tokens);
  }

  render(tokens: CompiledTokenSet): Readonly<Record<string, string>> {
    const { width, offset, style } = tokens.config.interaction.focusRing;
    if (style === "double") {
      // CSS splits the width of a double line into line, gap, and line.
      return {
        "--vx-focus-ring-line": "double",
        "--vx-focus-ring-line-width": `${width * 2 + FocusRingCssVarsView.#DOUBLE_GAP_PX}px`,
      };
    }
    if (style === "glow") {
      return {
        "--vx-focus-ring-glow": `0 0 ${width * 4}px ${Math.max(0, offset + width)}px color-mix(in srgb, var(--vx-focus-ring) 45%, transparent)`,
      };
    }
    return {};
  }
}
