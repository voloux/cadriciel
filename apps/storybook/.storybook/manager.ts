import { addons } from "storybook/manager-api";

import { volouxLightTheme } from "../src/constants/voloux_light_theme.js";

addons.setConfig({ theme: volouxLightTheme, sidebar: { showRoots: true } });
