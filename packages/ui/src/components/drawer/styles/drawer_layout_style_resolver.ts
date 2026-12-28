import { BaseStyleResolver, GesturePhysicsController } from "@voloux/ui/core";

import type { PrimitiveStyle, SafeAreaEdge } from "@voloux/ui/primitives";

import type { DrawerLayoutInput } from "../types/drawer_layout_input.js";
import type { DrawerLayoutResult } from "../types/drawer_layout_result.js";
import type { DrawerPanelStyles } from "../types/drawer_panel_styles.js";
import type { DrawerPhysicalSide } from "../types/drawer_physical_side.js";
import type { DrawerSize } from "../types/drawer_size.js";

export class DrawerLayoutStyleResolver extends BaseStyleResolver<
  DrawerLayoutInput,
  DrawerLayoutResult
> {
  static readonly #FACING: Readonly<Record<DrawerPhysicalSide, SafeAreaEdge>> = {
    left: "right",
    right: "left",
    top: "bottom",
    bottom: "top",
  };

  /** The edges of the window that a drawer touches, all but the one that faces the page. */
  static resolveSafeAreaEdges(side: DrawerPhysicalSide, size: DrawerSize): readonly SafeAreaEdge[] {
    const edges = ["top", "right", "bottom", "left"] as const;
    return size === "full"
      ? edges
      : edges.filter((edge) => edge !== DrawerLayoutStyleResolver.#FACING[side]);
  }

  /** Lets the box that holds the parts of the panel place them the way the panel is told to. */
  static splitPanel(panelStyle: PrimitiveStyle): DrawerPanelStyles {
    const {
      alignContent,
      alignItems,
      columnGap,
      flexDirection,
      flexWrap,
      gap,
      justifyContent,
      rowGap,
      ...surface
    } = panelStyle;
    return {
      surface: { ...surface, flexDirection: "column" },
      parts: {
        display: "flex",
        flex: 1,
        minHeight: 0,
        alignContent,
        alignItems,
        flexDirection,
        flexWrap,
        gap,
        columnGap,
        rowGap,
        justifyContent,
      },
    };
  }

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
