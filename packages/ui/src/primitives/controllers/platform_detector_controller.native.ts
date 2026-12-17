import { Platform } from "react-native";

import type { RuntimePlatformKind } from "@voloux/ui/core";

export class PlatformDetectorController {
  static isApplePlatform(): boolean {
    return Platform.OS === "ios" || Platform.OS === "macos";
  }

  static getPlatformKind(): RuntimePlatformKind {
    return "native";
  }

  isApplePlatform(): boolean {
    return PlatformDetectorController.isApplePlatform();
  }

  getPlatformKind(): RuntimePlatformKind {
    return PlatformDetectorController.getPlatformKind();
  }
}
