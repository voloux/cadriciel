import { BaseStyleResolver } from "@voloux/ui/core";

import type { DropdownMenuOriginInput } from "../types/dropdown_menu_origin_input.js";

export class DropdownMenuOriginStyleResolver extends BaseStyleResolver<
  DropdownMenuOriginInput,
  string
> {
  static resolve(input: DropdownMenuOriginInput): string {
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

  resolve(input: DropdownMenuOriginInput): string {
    return DropdownMenuOriginStyleResolver.resolve(input);
  }
}
