import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { DividerController } from "../controllers/divider_controller.js";
import { DividerStyleResolver } from "../styles/divider_style_resolver.js";

import type { ReactElement } from "react";

import type { DividerProps } from "../types/divider_props.js";
import type { DividerState } from "../types/divider_state.js";
import type { DividerStyles } from "../types/divider_styles.js";

export function Divider(props: DividerProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();

  const hasLabel = props.label !== undefined && props.label !== null;
  const labelText = typeof props.label === "string" ? props.label : undefined;

  const [state] = useMvcController<DividerState, DividerController>(
    () =>
      new DividerController({
        orientation: props.orientation,
        variant: props.variant,
        hasLabel,
        labelText,
        animated: props.animated,
        decorative: props.decorative,
        ariaLabel: props.ariaLabel,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (controller) => {
      controller.syncOptions({
        orientation: props.orientation,
        variant: props.variant,
        hasLabel,
        labelText,
        animated: props.animated,
        decorative: props.decorative,
        ariaLabel: props.ariaLabel,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const styles = useMemo(
    (): DividerStyles =>
      DividerStyleResolver.resolve({
        orientation: state.orientation,
        variant: state.variant,
        animated: state.animated,
        reducedMotion: state.reducedMotion,
        tokens,
        config,
        scheme,
        style: props.style,
      }),
    [
      state.orientation,
      state.variant,
      state.animated,
      state.reducedMotion,
      tokens,
      config,
      scheme,
      props.style,
    ],
  );

  if (state.hasLabel && state.orientation === "horizontal") {
    return (
      <Box
        ariaHidden={state.isDecorative ? true : undefined}
        ariaLabel={state.isDecorative ? props.ariaLabel : state.labelledName}
        ariaOrientation={state.isDecorative ? undefined : state.orientation}
        id={props.id}
        ref={props.ref}
        role={state.isDecorative ? "none" : "separator"}
        style={styles.labelWrapperStyle}
        testId={props.testId}
      >
        <Box ariaHidden style={styles.segmentStyle} />
        <TextPrimitive as="span" style={styles.labelTextStyle}>
          {props.label}
        </TextPrimitive>
        <Box ariaHidden style={styles.segmentStyle} />
      </Box>
    );
  }

  return (
    <Box
      ariaHidden={state.isDecorative ? true : undefined}
      ariaLabel={props.ariaLabel}
      ariaOrientation={state.isDecorative ? undefined : state.orientation}
      id={props.id}
      ref={props.ref}
      role={state.isDecorative ? "none" : "separator"}
      style={styles.standaloneStyle}
      testId={props.testId}
    />
  );
}
