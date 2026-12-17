import { BaseView } from "@voloux/ui/core";

import type { ThemeInitScriptOptions } from "../types/theme_init_script_options.js";

/**
 * Generates a compact, blocking inline script that resolves the persisted or OS color scheme onto
 * `document.documentElement` (`data-vx-scheme`) before first paint, eliminating dark-mode Flash of
 * Unstyled Content (FOUC) during SSR hydration.
 */
export class ThemeInitScriptView extends BaseView<ThemeInitScriptOptions | undefined, string> {
  static render(options?: ThemeInitScriptOptions): string {
    return new ThemeInitScriptView().render(options);
  }

  render(options?: ThemeInitScriptOptions): string {
    const storageKey = JSON.stringify(options?.storageKey ?? "voloux-scheme");
    const defaultScheme = JSON.stringify(options?.defaultScheme ?? "system");
    const attribute = JSON.stringify(options?.attribute ?? "data-vx-scheme");
    return [
      "(function(){try{",
      `var k=${storageKey},d=${defaultScheme},a=${attribute},s=null;`,
      "try{s=localStorage.getItem(k);}catch(e){}",
      "var m=(s==='light'||s==='dark')?s:d;",
      "if(m==='system'){m=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}",
      "document.documentElement.setAttribute(a,m);",
      "document.documentElement.style.colorScheme=m;",
      "}catch(e){}})();",
    ].join("");
  }
}
