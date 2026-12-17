import { BaseStyleResolver, GesturePhysicsController } from "@voloux/ui/core";

import type { DrawerLayoutInput } from "../types/drawer_layout_input.js";
import type { DrawerLayoutResult } from "../types/drawer_layout_result.js";
import type { DrawerSize } from "../types/drawer_size.js";

export class DrawerLayoutStyleResolver extends BaseStyleResolver<
  DrawerLayoutInput,
  DrawerLayoutResult
> {
  static resolveDimension(size: DrawerSize): number | string {
    switch (size) {
      case "sm": {
        return 280;
      }
      case "md": {
        return 380;
      }
      case "lg": {
        return 520;
      }
      case "full": {
        return "100%";
      }
    }
  }

  static resolve(input: DrawerLayoutInput): DrawerLayoutResult {
    const dimension = DrawerLayoutStyleResolver.resolveDimension(input.size);

    if (input.side === "top") {
      return {
        physicalSide: "top",
        justifyContent: "flex-start",
        alignItems: "flex-start",
        width: "100%",
        height: dimension,
      };
    }

    if (input.side === "bottom") {
      return {
        physicalSide: "bottom",
        justifyContent: "flex-start",
        alignItems: "flex-end",
        width: "100%",
        height: dimension,
      };
    }

    const physical = GesturePhysicsController.resolveLogicalDirection(
      input.side,
      input.writingDirection,
    );
    return {
      physicalSide: physical,
      justifyContent: input.side === "start" ? "flex-start" : "flex-end",
      alignItems: "stretch",
      width: dimension,
      height: "100%",
    };
  }

  resolve(input: DrawerLayoutInput): DrawerLayoutResult {
    return DrawerLayoutStyleResolver.resolve(input);
  }
}
