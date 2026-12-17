import { PresentationModel } from "@voloux/ui/core";

import type { KbdOptions } from "../types/kbd_options.js";
import type { KbdProps } from "../types/kbd_props.js";
import type { KbdState } from "../types/kbd_state.js";

export class KbdModel extends PresentationModel<KbdState> {
  constructor(options?: KbdOptions) {
    super(KbdModel.resolveState(options ?? { detectedApple: false }));
  }

  static resolveIsApple(platform: KbdProps["platform"], detectedApple: boolean): boolean {
    if (platform === "mac" || platform === "ios") {
      return true;
    }
    if (platform === "windows" || platform === "linux" || platform === "android") {
      return false;
    }
    return detectedApple;
  }

  static resolveState(options: KbdOptions): KbdState {
    return {
      ready: true,
      isApple: KbdModel.resolveIsApple(options.platform, options.detectedApple),
      size: options.size ?? "sm",
      pressed: options.pressed === true,
    };
  }

  syncOptions(options: KbdOptions): void {
    const next = KbdModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.isApple === next.isApple &&
        prev.size === next.size &&
        prev.pressed === next.pressed
      ) {
        return prev;
      }
      return next;
    });
  }
}
