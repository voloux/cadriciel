import { BaseStyleResolver } from "@voloux/ui/core";

import type { TooltipOriginInput } from "../types/tooltip_origin_input.js";

export class TooltipOriginStyleResolver extends BaseStyleResolver<TooltipOriginInput, string> {
  static resolve(input: TooltipOriginInput): string {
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

  resolve(input: TooltipOriginInput): string {
    return TooltipOriginStyleResolver.resolve(input);
  }
}
