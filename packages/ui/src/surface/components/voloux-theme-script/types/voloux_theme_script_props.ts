import type { ThemeInitScriptOptions } from "../../../types/theme_init_script_options.js";

export interface VolouxThemeScriptProps extends ThemeInitScriptOptions {
  readonly nonce?: string | undefined;
}
