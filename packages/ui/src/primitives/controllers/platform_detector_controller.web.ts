import type { RuntimePlatformKind } from "@voloux/ui/core";

export class PlatformDetectorController {
  static readonly APPLE_PLATFORM_REGEX = /Mac|iPhone|iPad|iPod/i;

  static isApplePlatform(): boolean {
    if (typeof navigator === "undefined") {
      return false;
    }
    const source = navigator.platform.length > 0 ? navigator.platform : navigator.userAgent;
    return PlatformDetectorController.APPLE_PLATFORM_REGEX.test(source);
  }

  static getPlatformKind(): RuntimePlatformKind {
    return "web";
  }

  isApplePlatform(): boolean {
    return PlatformDetectorController.isApplePlatform();
  }

  getPlatformKind(): RuntimePlatformKind {
    return PlatformDetectorController.getPlatformKind();
  }
}
