import { BaseModel } from "@voloux/ui/core";

import type { ElectronWindowInsets } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { SafeAreaEdge } from "../types/safe_area_edge.js";
import type { SafeAreaPrimitiveState } from "../types/safe_area_primitive_state.js";

export class SafeAreaPrimitiveModel extends BaseModel<SafeAreaPrimitiveState> {
  static readonly DEFAULT_EDGES: readonly SafeAreaEdge[] = ["top", "right", "bottom", "left"];

  constructor(edges?: readonly SafeAreaEdge[]) {
    super({ edges: edges ?? SafeAreaPrimitiveModel.DEFAULT_EDGES });
  }

  static resolveEdges(edges: readonly SafeAreaEdge[] | undefined): readonly SafeAreaEdge[] {
    return edges ?? SafeAreaPrimitiveModel.DEFAULT_EDGES;
  }

  static resolveWebStyle(
    edges: readonly SafeAreaEdge[] | undefined,
    style: PrimitiveStyle | undefined,
  ): PrimitiveStyle {
    const resolvedEdges = SafeAreaPrimitiveModel.resolveEdges(edges);
    const safeStyle: Record<string, unknown> = {};
    for (const edge of resolvedEdges) {
      if (edge === "top") {
        safeStyle.paddingTop = "env(safe-area-inset-top, 0px)";
      } else if (edge === "right") {
        safeStyle.paddingRight = "env(safe-area-inset-right, 0px)";
      } else if (edge === "bottom") {
        safeStyle.paddingBottom = "env(safe-area-inset-bottom, 0px)";
      } else {
        safeStyle.paddingLeft = "env(safe-area-inset-left, 0px)";
      }
    }
    if (style !== undefined) {
      return { ...safeStyle, ...style };
    }
    return safeStyle;
  }

  static resolveElectronStyle(
    edges: readonly SafeAreaEdge[] | undefined,
    titleBarInsets: ElectronWindowInsets,
    style: PrimitiveStyle | undefined,
  ): PrimitiveStyle {
    const resolvedEdges = SafeAreaPrimitiveModel.resolveEdges(edges);
    const safeStyle: Record<string, unknown> = {};
    for (const edge of resolvedEdges) {
      if (edge === "top") {
        safeStyle.paddingTop =
          titleBarInsets.top > 0
            ? `max(${String(titleBarInsets.top)}px, env(titlebar-area-height, 0px), env(safe-area-inset-top, 0px))`
            : "max(env(titlebar-area-height, 0px), env(safe-area-inset-top, 0px))";
      } else if (edge === "right") {
        safeStyle.paddingRight =
          titleBarInsets.right > 0
            ? `max(${String(titleBarInsets.right)}px, env(safe-area-inset-right, 0px))`
            : "env(safe-area-inset-right, 0px)";
      } else if (edge === "bottom") {
        safeStyle.paddingBottom =
          titleBarInsets.bottom > 0
            ? `max(${String(titleBarInsets.bottom)}px, env(safe-area-inset-bottom, 0px))`
            : "env(safe-area-inset-bottom, 0px)";
      } else {
        safeStyle.paddingLeft =
          titleBarInsets.left > 0
            ? `max(${String(titleBarInsets.left)}px, env(titlebar-area-x, 0px), env(safe-area-inset-left, 0px))`
            : "max(env(titlebar-area-x, 0px), env(safe-area-inset-left, 0px))";
      }
    }
    if (style !== undefined) {
      return { ...safeStyle, ...style };
    }
    return safeStyle;
  }

  static shouldUseNativeSafeAreaView(edges: readonly SafeAreaEdge[] | undefined): boolean {
    return (
      edges === undefined ||
      (edges.includes("top") &&
        edges.includes("right") &&
        edges.includes("bottom") &&
        edges.includes("left"))
    );
  }

  static includesTopEdge(edges: readonly SafeAreaEdge[] | undefined): boolean {
    return edges === undefined || edges.includes("top");
  }
}
