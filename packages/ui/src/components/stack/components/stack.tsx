import { Children, Fragment, isValidElement, useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { buildStackStyle } from "../styles/build-stack-style.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { StackProps } from "../types/stack-props.js";

function extractStableKey(child: ReactNode, fallbackCounter: number): string {
  if (isValidElement(child) && child.key !== null) {
    return child.key;
  }
  return `item-${fallbackCounter}`;
}

export function Stack(props: StackProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();

  const resolvedDir = props.dir ?? config.layout.direction;
  const writingDirection: "ltr" | "rtl" = resolvedDir === "rtl" ? "rtl" : "ltr";
  // The config default "auto" means "follow the document". Writing it out as dir="auto"
  // would make the browser pick each stack's direction from its first strong character,
  // flipping layouts that merely start with text in another script.
  const dirAttribute = props.dir ?? (resolvedDir === "auto" ? undefined : resolvedDir);

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const computedStyle = useMemo((): PrimitiveStyle => {
    const base = buildStackStyle(props, tokens, writingDirection);
    if (config.motion.layoutTransitions && !reducedMotion && base.transition === undefined) {
      return {
        ...base,
        transition: "gap var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      };
    }
    return base;
  }, [props, tokens, writingDirection, config.motion.layoutTransitions, reducedMotion]);

  const renderedChildren = useMemo((): ReactNode => {
    const validChildren = Children.toArray(props.children);
    if (props.divider === undefined || props.divider === null || validChildren.length <= 1) {
      return validChildren;
    }

    const interleaved: ReactNode[] = [];
    let counter = 0;
    for (const child of validChildren) {
      const key = extractStableKey(child, counter);
      if (counter > 0) {
        interleaved.push(<Fragment key={`divider-${key}`}>{props.divider}</Fragment>);
      }
      interleaved.push(<Fragment key={`child-${key}`}>{child}</Fragment>);
      counter += 1;
    }
    return interleaved;
  }, [props.children, props.divider]);

  return (
    <Box
      ariaLabel={props.ariaLabel}
      as={props.as}
      dir={dirAttribute}
      id={props.id}
      ref={props.ref}
      role={props.role}
      style={computedStyle}
      testId={props.testId}
    >
      {renderedChildren}
    </Box>
  );
}
