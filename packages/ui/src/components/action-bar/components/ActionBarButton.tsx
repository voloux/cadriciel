import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { InteractiveSurface } from "@voloux/ui/surface";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";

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
    radiusFull,
    testId,
    onSelect,
  } = props;

  const staggerDelay = useStaggerDelay(index, { stepMs: 40, durationScale, reducedMotion });

  return (
    <Box
      style={{
        display: "inline-flex",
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
        radius={radiusFull}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          gap,
          minHeight,
          paddingInline,
        }}
        testID={testId}
        tier="raised"
        tone={action.tone ?? "neutral"}
      >
        {action.icon !== undefined ? (
          <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
            {action.icon}
          </TextPrimitive>
        ) : null}
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize,
            lineHeight: `${String(lineHeight)}px`,
            fontWeight,
            whiteSpace: "nowrap",
          }}
        >
          {action.label}
        </TextPrimitive>
      </InteractiveSurface>
    </Box>
  );
}
