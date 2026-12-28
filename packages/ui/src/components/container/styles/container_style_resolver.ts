import { BaseStyleResolver } from "@voloux/ui/core";

import { SpacingValueResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ContainerProps } from "../types/container_props.js";
import type { ContainerStyleInput } from "../types/container_style_input.js";

export class ContainerStyleResolver extends BaseStyleResolver<ContainerStyleInput, PrimitiveStyle> {
  static resolve(input: ContainerStyleInput): PrimitiveStyle {
    const { props, tokens, config, reducedMotion } = input;
    const isCentered = props.centered !== false;
    const enableContainerQuery = config.layout.containerQueries && props.containerQuery !== false;
    const baseStyle: PrimitiveStyle = {
      width: "100%",
      boxSizing: "border-box",
      maxWidth: ContainerStyleResolver.#resolveMaxWidth(props.maxWidth, config),
      paddingInline: SpacingValueResolver.resolve(props.padding ?? "md", tokens.spacing),
      marginInline: isCentered ? "auto" : undefined,
      ...(enableContainerQuery ? { containerType: "inline-size" } : {}),
      ...(enableContainerQuery && props.containerName !== undefined
        ? { containerName: props.containerName }
        : {}),
    };

    const mergedStyle: PrimitiveStyle =
      props.style !== undefined ? { ...baseStyle, ...props.style } : baseStyle;

    if (config.motion.layoutTransitions && !reducedMotion && mergedStyle.transition === undefined) {
      return {
        ...mergedStyle,
        transition:
          "max-width var(--vx-motion-duration-base) var(--vx-motion-ease-standard), padding var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      };
    }

    return mergedStyle;
  }

  static #resolveMaxWidth(
    maxWidth: ContainerProps["maxWidth"],
    config: ResolvedVolouxConfig,
  ): number | string {
    const key = maxWidth ?? "lg";
    if (key === "full") {
      return "100%";
    }
    return config.layout.breakpoints[key];
  }

  resolve(input: ContainerStyleInput): PrimitiveStyle {
    return ContainerStyleResolver.resolve(input);
  }
}
