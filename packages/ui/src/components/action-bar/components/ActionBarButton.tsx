import { Box, MeasuredView, TextPrimitive } from "@voloux/ui/primitives";
import { InteractiveSurface, useVolouxConfig } from "@voloux/ui/surface";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";
import {
  ControlLabelStyleResolver,
  IconSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { ActionBarButtonProps } from "../types/action_bar_button_props.js";

export function ActionBarButton(props: ActionBarButtonProps): ReactElement {
  const {
    action,
    index,
    durationScale,
    reducedMotion,
    fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    minHeight,
    paddingInline,
    gap,
    radius,
    canShrink,
    testId,
    onMeasure,
    onSelect,
  } = props;

  const config = useVolouxConfig();
  const staggerDelay = useStaggerDelay(index, { stepMs: 40, durationScale, reducedMotion });

  return (
    <MeasuredView
      measureKey={props.measureKey}
      onMeasure={onMeasure}
      style={{
        display: "inline-flex",
        // Shows its natural width, unless it has to shrink.
        ...(canShrink === true ? ControlLabelStyleResolver.WRAPPER : { flexShrink: 0 }),
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both",
        animationDelay: staggerDelay,
      }}
    >
      <InteractiveSurface
        accessibilityLabel={action.label}
        disabled={action.disabled}
        distinct
        emphasis="soft"
        onPress={() => {
          onSelect(action);
        }}
        radius={radius}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          ...ControlLabelStyleResolver.WRAPPER,
          gap,
          minHeight,
          paddingInline,
        }}
        testID={testId}
        tier="raised"
        tone={action.tone ?? "neutral"}
      >
        {action.icon !== undefined ? (
          <Box ariaHidden as="span" style={ControlLabelStyleResolver.ICON}>
            <IconSlot icon={action.icon} size="sm" />
          </Box>
        ) : null}
        <TextPrimitive
          as="span"
          numberOfLines={1}
          style={{
            fontFamily,
            fontSize,
            lineHeight: `${String(lineHeight)}px`,
            fontWeight,
            ...UiLabelStyleResolver.resolveButton(config),
          }}
        >
          {action.label}
        </TextPrimitive>
      </InteractiveSurface>
    </MeasuredView>
  );
}
