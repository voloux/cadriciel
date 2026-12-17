import { RuntimePlatformModel } from "@voloux/ui/core";

import type { RuntimePlatformKind } from "@voloux/ui/core";

import type { AdaptivePresentationInput } from "../types/adaptive_presentation_input.js";
import type { AdaptivePresentationMode } from "../types/adaptive_presentation_mode.js";

export class AdaptivePresentationController {
  static subscribeNoop(): () => void {
    return (): void => undefined;
  }

  static getClientPlatformKindSnapshot(): RuntimePlatformKind {
    return RuntimePlatformModel.detectPlatformKind();
  }

  static getServerPlatformKindSnapshot(): RuntimePlatformKind {
    return "web";
  }

  static resolve(input: AdaptivePresentationInput): AdaptivePresentationMode {
    if (input.adaptivePresentation === "native-style") {
      return "native-style";
    }
    if (input.adaptivePresentation === "web-style") {
      return "web-style";
    }
    const platformKind = input.platformKind ?? RuntimePlatformModel.detectPlatformKind();
    if (platformKind === "electron") {
      return "web-style";
    }
    if (input.isBelowSmallBreakpoint) {
      return "native-style";
    }
    return "web-style";
  }

  resolve(input: AdaptivePresentationInput): AdaptivePresentationMode {
    return AdaptivePresentationController.resolve(input);
  }
}
