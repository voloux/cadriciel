import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ContainerProps } from "../types/container-props.js";

function resolveMaxWidth(
  maxWidth: ContainerProps["maxWidth"],
  config: ResolvedVolouxConfig,
): number | string {
  const key = maxWidth ?? "lg";
  if (key === "full") {
    return "100%";
  }
  return config.layout.breakpoints[key];
}

function resolveGutter(
  padding: number | string | undefined,
  tokens: CompiledTokenSet,
): number | string {
  if (padding === undefined) {
    return tokens.spacing["4"] ?? 16;
  }
  if (typeof padding === "number") {
    return padding;
  }
  const tokenVal = tokens.spacing[padding];
  if (tokenVal !== undefined) {
    return tokenVal;
  }
  return padding;
}

export function buildContainerStyle(
  props: ContainerProps,
  tokens: CompiledTokenSet,
  config: ResolvedVolouxConfig,
): PrimitiveStyle {
  const isCentered = props.centered !== false;
  const baseStyle: PrimitiveStyle = {
    width: "100%",
    boxSizing: "border-box",
    maxWidth: resolveMaxWidth(props.maxWidth, config),
    paddingInline: resolveGutter(props.padding, tokens),
    marginInline: isCentered ? "auto" : undefined,
  };

  if (props.style !== undefined) {
    return { ...baseStyle, ...props.style };
  }
  return baseStyle;
}
