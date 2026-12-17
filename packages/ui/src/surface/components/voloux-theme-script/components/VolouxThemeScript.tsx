import { ThemeInitScriptView } from "../../../views/theme_init_script_view.js";

import type { ReactElement } from "react";

import type { VolouxThemeScriptProps } from "../types/voloux_theme_script_props.js";

export function VolouxThemeScript(props: VolouxThemeScriptProps): ReactElement {
  const scriptContent = ThemeInitScriptView.render({
    storageKey: props.storageKey,
    defaultScheme: props.defaultScheme,
    attribute: props.attribute,
  });

  return (
    <script data-vx-theme-init="true" nonce={props.nonce}>
      {scriptContent}
    </script>
  );
}
