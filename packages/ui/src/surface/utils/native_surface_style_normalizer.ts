import { NativeStyleNormalizer } from "@voloux/ui/core";

import type { CSSProperties } from "react";

import type { NativeFlow } from "@voloux/ui/core";

/** The `View` part of a web style on React Native. Text styles go to the content instead. */
export class NativeSurfaceStyleNormalizer {
  static normalize(
    extraStyle: CSSProperties | Record<string, unknown>,
    variables?: Readonly<Record<string, string>>,
    flow?: NativeFlow,
  ): Record<string, unknown> {
    return NativeStyleNormalizer.normalize(extraStyle, "ltr", variables, flow).viewStyle;
  }

  normalize(
    extraStyle: CSSProperties | Record<string, unknown>,
    variables?: Readonly<Record<string, string>>,
  ): Record<string, unknown> {
    return NativeSurfaceStyleNormalizer.normalize(extraStyle, variables);
  }
}
