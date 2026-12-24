import { BaseModel } from "@voloux/ui/core";

import type { ElectronWindowInsets } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { SafeAreaEdge } from "../types/safe_area_edge.js";
import type { SafeAreaPrimitiveState } from "../types/safe_area_primitive_state.js";

export class SafeAreaPrimitiveModel extends BaseModel<SafeAreaPrimitiveState> {
  static readonly DEFAULT_EDGES: readonly SafeAreaEdge[] = ["top", "right", "bottom", "left"];

  static readonly #PADDING_KEYS = {
    top: ["paddingTop", "paddingBlock"],
    right: ["paddingRight", "paddingInline"],
    bottom: ["paddingBottom", "paddingBlock"],
    left: ["paddingLeft", "paddingInline"],
  } as const satisfies Record<SafeAreaEdge, readonly [keyof PrimitiveStyle, keyof PrimitiveStyle]>;

  static readonly #AXIS_SIDES = [
    ["paddingInline", ["paddingLeft", "paddingRight"]],
    ["paddingBlock", ["paddingTop", "paddingBottom"]],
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
  ): PrimitiveStyle {
    return SafeAreaPrimitiveModel.#addInsets(edges, style, {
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
  ): PrimitiveStyle {
    return SafeAreaPrimitiveModel.#addInsets(edges, style, {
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
    insets: Readonly<Record<SafeAreaEdge, string>>,
  ): PrimitiveStyle {
    const out: Record<string, unknown> = { ...style };
    for (const edge of SafeAreaPrimitiveModel.resolveEdges(edges)) {
      const [ownKey, axisKey] = SafeAreaPrimitiveModel.#PADDING_KEYS[edge];
      const own = SafeAreaPrimitiveModel.#toCssLength(
        style?.[ownKey] ?? style?.[axisKey] ?? style?.padding,
      );
      out[ownKey] = own === null ? insets[edge] : `calc(${own} + ${insets[edge]})`;
    }

    // Physical longhands only win over `paddingInline` and `paddingBlock` when those are spelled
    // out per side, so the sides without an inset keep their value explicitly.
    for (const [axisKey, sides] of SafeAreaPrimitiveModel.#AXIS_SIDES) {
      const axisValue = style?.[axisKey];
      if (axisValue !== undefined && sides.some((side) => out[side] !== undefined)) {
        Reflect.deleteProperty(out, axisKey);
        for (const side of sides) {
          out[side] ??= axisValue;
        }
      }
    }
    return out;
  }

  /** Returns the value as a CSS length, or `null` when there is nothing to add to an inset. */
  static #toCssLength(value: number | string | undefined): string | null {
    if (typeof value === "number") {
      return value === 0 ? null : `${String(value)}px`;
    }
    // Multi-value shorthands ("8px 16px") cannot be used inside calc().
    return value === undefined || value === "0" || /\s/u.test(value.replaceAll(/\(.*\)/gu, ""))
      ? null
      : value;
  }
}
