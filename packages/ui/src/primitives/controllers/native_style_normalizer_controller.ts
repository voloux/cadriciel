import {
  NativeScrollStyleResolver,
  NativeStyleNormalizer,
  NativeTextStyleResolver,
} from "@voloux/ui/core";

import type { InheritedTextStyle, NativeFlow } from "@voloux/ui/core";

import type { NormalizedNativeViewStyle } from "../types/normalized_native_view_style.js";
import type { PrimitiveStyle } from "../types/primitive_style.js";

export class NativeStyleNormalizerController {
  /**
   * `variables` holds the custom properties of the nearest surface (`useSurfaceVariables`), and
   * `flow` tells how the container around the element places it (`NativeFlowContext`).
   */
  static normalizeViewStyle(
    style: PrimitiveStyle | undefined,
    direction: "ltr" | "rtl" = "ltr",
    variables?: Readonly<Record<string, string>>,
    flow?: NativeFlow,
  ): NormalizedNativeViewStyle {
    return NativeStyleNormalizer.normalize(style ?? {}, direction, variables, flow);
  }

  /** The style of a `View` around a `ContentLayout`, which scrolls the content where needed. */
  static normalizeFrameStyle(
    style: PrimitiveStyle | undefined,
    variables: Readonly<Record<string, string>> | undefined,
    flow: NativeFlow,
  ): Readonly<Record<string, unknown>> | undefined {
    return style === undefined
      ? undefined
      : NativeScrollStyleResolver.resolveFrame(
          style,
          NativeStyleNormalizer.normalize(style, "ltr", variables, flow).viewStyle,
        );
  }

  static normalizeTextStyle(
    style: PrimitiveStyle | undefined,
    inherited?: Record<string, unknown> | null,
    variables?: Readonly<Record<string, string>>,
    flow?: NativeFlow,
  ): Record<string, unknown> {
    if (style === undefined) {
      return { ...inherited };
    }
    const inheritedFontSize = inherited?.fontSize;
    const { viewStyle, extractedTextStyle } = NativeStyleNormalizerController.normalizeViewStyle(
      style.fontSize === undefined && typeof inheritedFontSize === "number"
        ? { ...style, fontSize: inheritedFontSize }
        : style,
      "ltr",
      variables,
      flow,
    );
    return NativeTextStyleResolver.merge(inherited, { ...viewStyle, ...extractedTextStyle });
  }

  static mergeInheritedTextStyle(
    parent: InheritedTextStyle | null,
    extracted: Record<string, unknown>,
  ): InheritedTextStyle {
    return NativeTextStyleResolver.inherit(parent, extracted);
  }

  static inheritedToRecord(inherited: InheritedTextStyle | null): Record<string, unknown> | null {
    return NativeTextStyleResolver.resolve(inherited);
  }

  normalizeViewStyle(
    style: PrimitiveStyle | undefined,
    direction: "ltr" | "rtl" = "ltr",
    variables?: Readonly<Record<string, string>>,
  ): NormalizedNativeViewStyle {
    return NativeStyleNormalizerController.normalizeViewStyle(style, direction, variables);
  }

  normalizeTextStyle(
    style: PrimitiveStyle | undefined,
    inherited?: Record<string, unknown> | null,
    variables?: Readonly<Record<string, string>>,
  ): Record<string, unknown> {
    return NativeStyleNormalizerController.normalizeTextStyle(style, inherited, variables);
  }

  mergeInheritedTextStyle(
    parent: InheritedTextStyle | null,
    extracted: Record<string, unknown>,
  ): InheritedTextStyle {
    return NativeStyleNormalizerController.mergeInheritedTextStyle(parent, extracted);
  }

  inheritedToRecord(inherited: InheritedTextStyle | null): Record<string, unknown> | null {
    return NativeStyleNormalizerController.inheritedToRecord(inherited);
  }
}
