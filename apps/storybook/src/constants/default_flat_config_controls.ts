import { ConfigController } from "@voloux/ui/config";

import { StorybookConfigController } from "../controllers/storybook_config_controller.js";
import { defaultStorybookConfig } from "./default_storybook_config.js";

import type { FlatConfigControls } from "../types/flat_config_controls.js";

export const defaultFlatConfigControls: FlatConfigControls =
  StorybookConfigController.toFlatControls(ConfigController.resolve(defaultStorybookConfig));
