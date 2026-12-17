import { BaseStyleResolver } from "@voloux/ui/core";

import type { PopoverOriginInput } from "../types/popover_origin_input.js";

export class PopoverOriginStyleResolver extends BaseStyleResolver<PopoverOriginInput, string> {
  static resolve(input: PopoverOriginInput): string {
    const startEdge = input.isRtl ? "right" : "left";
    const endEdge = input.isRtl ? "left" : "right";
    if (input.placement.startsWith("top")) {
      if (input.placement.endsWith("start")) {
        return `bottom ${startEdge}`;
      }
      if (input.placement.endsWith("end")) {
        return `bottom ${endEdge}`;
      }
      return "bottom center";
    }
    if (input.placement.startsWith("bottom")) {
      if (input.placement.endsWith("start")) {
        return `top ${startEdge}`;
      }
      if (input.placement.endsWith("end")) {
        return `top ${endEdge}`;
      }
      return "top center";
    }
    if (input.placement.startsWith("left")) {
      return "right center";
    }
    return "left center";
  }

  resolve(input: PopoverOriginInput): string {
    return PopoverOriginStyleResolver.resolve(input);
  }
}
