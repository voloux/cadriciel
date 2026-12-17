import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export class FilterBarStyleResolver extends BaseStyleResolver<
  { readonly tokens: CompiledTokenSet; readonly style?: PrimitiveStyle | undefined },
  PrimitiveStyle
> {
  static resolveContainerStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: options.tokens.spacing["2.5"] ?? 10,
      width: "100%",
      boxSizing: "border-box",
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveOptionPickerAnimation(reducedMotion: boolean, phase: string): string | undefined {
    if (reducedMotion) {
      return undefined;
    }
    if (phase === "exiting") {
      return "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards";
    }
    return "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  resolve(input: {
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    return FilterBarStyleResolver.resolveContainerStyle(input);
  }
}
