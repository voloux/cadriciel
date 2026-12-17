import { BaseStyleResolver } from "@voloux/ui/core";

import type { ContextMenuOriginInput } from "../types/context_menu_origin_input.js";

export class ContextMenuOriginStyleResolver extends BaseStyleResolver<
  ContextMenuOriginInput,
  string
> {
  static resolve(input: ContextMenuOriginInput): string {
    const vertical = input.placement.startsWith("top") ? "bottom" : "top";
    const isEnd = input.placement.endsWith("end");
    let horizontal: "left" | "right";
    if (input.isRtl) {
      horizontal = isEnd ? "left" : "right";
    } else {
      horizontal = isEnd ? "right" : "left";
    }
    return `${vertical} ${horizontal}`;
  }

  resolve(input: ContextMenuOriginInput): string {
    return ContextMenuOriginStyleResolver.resolve(input);
  }
}
