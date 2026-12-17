import { BaseView } from "../../core/mvc/index.js";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";

export class NativeTokenModuleView extends BaseView<CompiledTokenSet, string> {
  static render(tokens: CompiledTokenSet): string {
    return new NativeTokenModuleView().render(tokens);
  }

  render(tokens: CompiledTokenSet): string {
    const payload = JSON.stringify(
      {
        preset: tokens.config.preset,
        light: tokens.light,
        dark: tokens.dark,
        spacing: tokens.spacing,
        radii: tokens.radii,
        controlHeights: tokens.controlHeights,
        typography: tokens.typography,
        surface: tokens.config.surface,
        motion: tokens.config.motion,
        interaction: tokens.config.interaction,
      },
      null,
      2,
    );
    return `export const volouxNativeTokens = Object.freeze(${payload}) as const;\n`;
  }
}
