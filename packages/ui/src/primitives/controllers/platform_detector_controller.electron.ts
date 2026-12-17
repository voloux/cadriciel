import { RuntimePlatformModel } from "@voloux/ui/core";

import type { RuntimePlatformKind } from "@voloux/ui/core";

export class PlatformDetectorController {
  static isApplePlatform(): boolean {
    const adapter = RuntimePlatformModel.resolveGlobalAdapter();
    const osFamily = RuntimePlatformModel.detectOsFamily(adapter);
    return osFamily === "macos" || osFamily === "ios";
  }

  static getPlatformKind(): RuntimePlatformKind {
    return "electron";
  }

  isApplePlatform(): boolean {
    return PlatformDetectorController.isApplePlatform();
  }

  getPlatformKind(): RuntimePlatformKind {
    return PlatformDetectorController.getPlatformKind();
  }
}
