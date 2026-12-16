import { addons } from "storybook/manager-api";

import { volouxLightTheme } from "../src/constants/voloux-light-theme.js";

addons.setConfig({ theme: volouxLightTheme, sidebar: { showRoots: true } });
