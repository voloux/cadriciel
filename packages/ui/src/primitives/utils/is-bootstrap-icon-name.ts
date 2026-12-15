import { bootstrapIconPaths } from "../constants/bootstrap-icon-paths.js";

import type { BootstrapIconName } from "../types/bootstrap-icon-name.js";

export function isBootstrapIconName(value: unknown): value is BootstrapIconName {
  return typeof value === "string" && Object.hasOwn(bootstrapIconPaths, value);
}
