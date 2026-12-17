import { bootstrapIconPaths } from "../constants/bootstrap_icon_paths.js";

import type { BootstrapIconName } from "../types/bootstrap_icon_name.js";

export class IconRegistryController {
  static isBootstrapIconName(value: unknown): value is BootstrapIconName {
    return typeof value === "string" && Object.hasOwn(bootstrapIconPaths, value);
  }

  isBootstrapIconName(value: unknown): value is BootstrapIconName {
    return IconRegistryController.isBootstrapIconName(value);
  }
}
