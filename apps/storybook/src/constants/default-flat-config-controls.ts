import { resolveConfig } from "@voloux/ui/config";

import { volouxConfigToFlatControls } from "../utils/voloux-config-to-flat-controls.js";
import { defaultStorybookConfig } from "./default-storybook-config.js";

import type { FlatConfigControls } from "../types/flat-config-controls.js";

export const defaultFlatConfigControls: FlatConfigControls = volouxConfigToFlatControls(
  resolveConfig(defaultStorybookConfig),
);
