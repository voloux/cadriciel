import { MotionView } from "@voloux/ui/motion";
import { TextPrimitive } from "@voloux/ui/primitives";
import { InteractiveSurface, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";
import {
  ControlLabelStyleResolver,
  IconSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { FloatingActionButtonController } from "../controllers/floating_action_button_controller.js";

import type { ReactElement } from "react";

import type { FabSpeedDialItemProps } from "../types/fab_speed_dial_item_props.js";

export function FabSpeedDialItem(props: FabSpeedDialItemProps): ReactElement {
  const {
    action,
    index,
    totalCount,
    exiting,
    durationScale,
    reducedMotion,
    fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    radius,
    gap,
    maxWidth,
    paddingInline,
    testId,
    onSelect,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const staggerIndex = exiting ? Math.max(0, totalCount - 1 - index) : index;
  const staggerDelay = useStaggerDelay(staggerIndex, {
    stepMs: exiting ? 30 : 45,
    durationScale,
    reducedMotion,
  });

  let itemAnimation: string | undefined;
  if (!reducedMotion) {
    itemAnimation = exiting
      ? "vx-slide-down-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) both"
      : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both";
  }

  return (
    <MotionView
      style={{ display: "inline-flex", maxWidth, pointerEvents: exiting ? "none" : undefined }}
      tier="micro"
    >
      <InteractiveSurface
        accessibilityLabel={action.label}
        accessibilityRole="menuitem"
        disabled={action.disabled}
        emphasis="soft"
        onPress={() => {
          onSelect(action);
        }}
        radius={radius}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          gap,
          minHeight: FloatingActionButtonController.FAB_ACTION_SIZE_PX,
          paddingInline,
          ...ControlLabelStyleResolver.CONTROL,
          animation: itemAnimation,
          animationDelay: staggerDelay,
        }}
        testID={testId}
        tier="floating"
        tone={action.tone ?? "neutral"}
      >
        <TextPrimitive as="span" style={ControlLabelStyleResolver.ICON}>
          <IconSlot icon={action.icon} size={TextScaleResolver.resolve(tokens, 18)} />
        </TextPrimitive>
        <TextPrimitive
          as="span"
          numberOfLines={1}
          style={{
            ...ControlLabelStyleResolver.WRAPPER,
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
    </MotionView>
  );
}
