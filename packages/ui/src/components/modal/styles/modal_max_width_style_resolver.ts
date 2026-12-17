import { BaseStyleResolver } from "@voloux/ui/core";

import type { ModalSize } from "../types/modal_size.js";

export class ModalMaxWidthStyleResolver extends BaseStyleResolver<ModalSize, number | string> {
  static resolve(size: ModalSize): number | string {
    switch (size) {
      case "sm": {
        return 400;
      }
      case "md": {
        return 540;
      }
      case "lg": {
        return 720;
      }
      case "xl": {
        return 960;
      }
      case "full": {
        return "calc(100vw - 32px)";
      }
    }
  }

  resolve(size: ModalSize): number | string {
    return ModalMaxWidthStyleResolver.resolve(size);
  }
}
