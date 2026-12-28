import { BaseModel, WebStyleNormalizer } from "@voloux/ui/core";

import type { ElectronWindowInsets } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { SafeAreaEdge } from "../types/safe_area_edge.js";
import type { SafeAreaPrimitiveState } from "../types/safe_area_primitive_state.js";

export class SafeAreaPrimitiveModel extends BaseModel<SafeAreaPrimitiveState> {
  static readonly DEFAULT_EDGES: readonly SafeAreaEdge[] = ["top", "right", "bottom", "left"];

  /** The sides in the order in which CSS lists them. */
  static readonly #SIDES = [
    ["top", "paddingTop"],
    ["right", "paddingRight"],
    ["bottom", "paddingBottom"],
    ["left", "paddingLeft"],
  ] as const;

  constructor(edges?: readonly SafeAreaEdge[]) {
    super({ edges: edges ?? SafeAreaPrimitiveModel.DEFAULT_EDGES });
  }

  static resolveEdges(edges: readonly SafeAreaEdge[] | undefined): readonly SafeAreaEdge[] {
    return edges ?? SafeAreaPrimitiveModel.DEFAULT_EDGES;
  }

  static resolveWebStyle(
    edges: readonly SafeAreaEdge[] | undefined,
    style: PrimitiveStyle | undefined,
    direction?: "ltr" | "rtl",
  ): PrimitiveStyle {
    return SafeAreaPrimitiveModel.#addInsets(edges, style, direction, {
      top: "env(safe-area-inset-top, 0px)",
      right: "env(safe-area-inset-right, 0px)",
      bottom: "env(safe-area-inset-bottom, 0px)",
      left: "env(safe-area-inset-left, 0px)",
    });
  }

  static resolveElectronStyle(
    edges: readonly SafeAreaEdge[] | undefined,
    titleBarInsets: ElectronWindowInsets,
    style: PrimitiveStyle | undefined,
    direction?: "ltr" | "rtl",
  ): PrimitiveStyle {
    return SafeAreaPrimitiveModel.#addInsets(edges, style, direction, {
      top:
        titleBarInsets.top > 0
          ? `max(${String(titleBarInsets.top)}px, env(titlebar-area-height, 0px), env(safe-area-inset-top, 0px))`
          : "max(env(titlebar-area-height, 0px), env(safe-area-inset-top, 0px))",
      right:
        titleBarInsets.right > 0
          ? `max(${String(titleBarInsets.right)}px, env(safe-area-inset-right, 0px))`
          : "env(safe-area-inset-right, 0px)",
      bottom:
        titleBarInsets.bottom > 0
          ? `max(${String(titleBarInsets.bottom)}px, env(safe-area-inset-bottom, 0px))`
          : "env(safe-area-inset-bottom, 0px)",
      left:
        titleBarInsets.left > 0
          ? `max(${String(titleBarInsets.left)}px, env(titlebar-area-x, 0px), env(safe-area-inset-left, 0px))`
          : "max(env(titlebar-area-x, 0px), env(safe-area-inset-left, 0px))",
    });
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

  /**
   * Adds each edge's inset to the padding the style already asks for. Replacing one with the other
   * would either drop the design's own spacing or slide content under a notch or home indicator.
   */
  static #addInsets(
    edges: readonly SafeAreaEdge[] | undefined,
    style: PrimitiveStyle | undefined,
    direction: "ltr" | "rtl" | undefined,
    insets: Readonly<Record<SafeAreaEdge, string>>,
  ): PrimitiveStyle {
    const insetEdges = SafeAreaPrimitiveModel.resolveEdges(edges);
    if (insetEdges.length === 0) {
      return style ?? {};
    }
    const out = Object.fromEntries(
      Object.entries(style ?? {}).filter(([key]) => !key.startsWith("padding")),
    );
    const padding = WebStyleNormalizer.readPadding(style ?? {}, direction);
    for (const [index, [edge, key]] of SafeAreaPrimitiveModel.#SIDES.entries()) {
      const own = padding[index];
      if (insetEdges.includes(edge)) {
        const length = SafeAreaPrimitiveModel.#toCssLength(own);
        out[key] = length === null ? insets[edge] : `calc(${length} + ${insets[edge]})`;
      } else if (own !== undefined) {
        out[key] = own;
      }
    }
    return out;
  }

  /** Returns the value as a CSS length, or `null` when there is nothing to add to an inset. */
  static #toCssLength(value: unknown): string | null {
    if (typeof value === "number") {
      return value === 0 ? null : `${String(value)}px`;
    }
    return typeof value === "string" && value !== "0" ? value : null;
  }
}
