import { PlatformRuntime } from "../runtime/platform_runtime.js";

import type { PlatformConfig } from "../types/platform_config.js";

export function createPlatform(config: PlatformConfig): PlatformRuntime {
  return new PlatformRuntime(config);
}
