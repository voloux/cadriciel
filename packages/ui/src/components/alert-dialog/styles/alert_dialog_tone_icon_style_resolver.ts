import { BaseStyleResolver } from "@voloux/ui/core";

import type { BootstrapIconName } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export class AlertDialogToneIconStyleResolver extends BaseStyleResolver<
  SemanticTone,
  BootstrapIconName
> {
  static resolve(tone: SemanticTone): BootstrapIconName {
    if (tone === "danger") {
      return "exclamation-circle";
    }
    if (tone === "warning") {
      return "exclamation-triangle";
    }
    if (tone === "success") {
      return "check-circle";
    }
    return "info-circle";
  }

  resolve(tone: SemanticTone): BootstrapIconName {
    return AlertDialogToneIconStyleResolver.resolve(tone);
  }
}
