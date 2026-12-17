import { Children, Fragment, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { StackController } from "../controllers/stack_controller.js";
import { StackStyleResolver } from "../styles/stack_style_resolver.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { StackProps } from "../types/stack_props.js";
import type { StackState } from "../types/stack_state.js";

export function Stack(props: StackProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();

  const [state] = useMvcController<StackState, StackController>(
    () =>
      new StackController({
        dir: props.dir,
        configDirection: config.layout.direction,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (controller) => {
      controller.syncOptions({
        dir: props.dir,
        configDirection: config.layout.direction,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const computedStyle = useMemo(
    (): PrimitiveStyle =>
      StackStyleResolver.resolve({
        props,
        tokens,
        writingDirection: state.writingDirection,
        layoutTransitions: config.motion.layoutTransitions,
        reducedMotion: state.reducedMotion,
      }),
    [props, tokens, state.writingDirection, state.reducedMotion, config.motion.layoutTransitions],
  );

  const renderedChildren = useMemo((): ReactNode => {
    const validChildren = Children.toArray(props.children);
    if (props.divider === undefined || props.divider === null || validChildren.length <= 1) {
      return validChildren;
    }

    const interleaved: ReactNode[] = [];
    let counter = 0;
    for (const child of validChildren) {
      const key = StackController.extractStableKey(child, counter);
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
      dir={state.dirAttribute}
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
