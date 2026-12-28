import { bootstrapIconPaths } from "../constants/bootstrap_icon_paths.js";

import type { BootstrapIconName } from "../types/bootstrap_icon_name.js";
import type { BootstrapIconPathEntry } from "../types/bootstrap_icon_path_entry.js";

export class IconRegistryController {
  static isBootstrapIconName(value: unknown): value is BootstrapIconName {
    return typeof value === "string" && Object.hasOwn(bootstrapIconPaths, value);
  }

  /** The drawing of an icon. Names from stored data may be unknown: those have an empty one. */
  static resolvePaths(name: string): readonly BootstrapIconPathEntry[] {
    return IconRegistryController.isBootstrapIconName(name) ? bootstrapIconPaths[name] : [];
  }

  isBootstrapIconName(value: unknown): value is BootstrapIconName {
    return IconRegistryController.isBootstrapIconName(value);
  }
}
