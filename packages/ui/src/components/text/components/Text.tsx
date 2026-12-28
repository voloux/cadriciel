import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { TextController } from "../controllers/text_controller.js";
import { TextStyleResolver } from "../styles/text_style_resolver.js";

import type { ReactElement } from "react";

import type { TextProps } from "../types/text_props.js";
import type { TextState } from "../types/text_state.js";
import type { TextStyles } from "../types/text_styles.js";

export function Text(props: TextProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();

  const [state, controller] = useMvcController<TextState, TextController>(
    () =>
      new TextController({
        variant: props.variant,
        as: props.as,
        numberOfLines: props.numberOfLines,
        expandable: props.expandable,
        defaultExpanded: props.defaultExpanded,
        expandLabel: props.expandLabel,
        collapseLabel: props.collapseLabel,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (activeController) => {
      activeController.syncOptions({
        variant: props.variant,
        as: props.as,
        numberOfLines: props.numberOfLines,
        expandable: props.expandable,
        defaultExpanded: props.defaultExpanded,
        expandLabel: props.expandLabel,
        collapseLabel: props.collapseLabel,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const styles = useMemo(
    (): TextStyles =>
      TextStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        size: props.size,
        weight: props.weight,
        tone: props.tone,
        muted: props.muted,
        align: props.align,
        tabularNumerals: props.tabularNumerals,
        style: props.style,
      }),
    [
      tokens,
      config,
      scheme,
      state,
      props.size,
      props.weight,
      props.tone,
      props.muted,
      props.align,
      props.tabularNumerals,
      props.style,
    ],
  );

  const handleToggle = useCallback((): void => {
    controller.toggleExpanded();
  }, [controller]);

  if (!state.canExpand) {
    return (
      <TextPrimitive
        ariaLabel={props.ariaLabel}
        as={state.tag}
        htmlFor={props.htmlFor}
        id={props.id}
        numberOfLines={state.effectiveLines}
        selectable={props.selectable}
        style={styles.expandableTextStyle}
        testId={props.testId}
      >
        {props.children}
      </TextPrimitive>
    );
  }

  return (
    <Box style={styles.containerStyle}>
      <TextPrimitive
        ariaLabel={props.ariaLabel}
        as={state.tag}
        htmlFor={props.htmlFor}
        id={props.id}
        numberOfLines={state.effectiveLines}
        selectable={props.selectable}
        style={styles.expandableTextStyle}
        testId={props.testId}
      >
        {props.children}
      </TextPrimitive>
      <PressablePrimitive
        ariaExpanded={state.expanded}
        expandHitTarget
        onPress={handleToggle}
        style={styles.toggleStyle}
        testId={props.testId !== undefined ? `${props.testId}-toggle` : undefined}
        type="button"
      >
        <TextPrimitive as="span" style={styles.toggleLabelStyle}>
          {state.expanded ? state.collapseLabel : state.expandLabel}
        </TextPrimitive>
      </PressablePrimitive>
    </Box>
  );
}
