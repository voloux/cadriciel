import { useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  BackdropColorResolver,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  IconSlot,
  SwipeGestureController,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { EMPTY_SWIPE_ACTIONS } from "../constants/empty_swipe_actions.js";
import { LONGEST_REBOUND_MS } from "../constants/longest_rebound_ms.js";
import { SWIPE_REBOUND_TRANSITION } from "../constants/swipe_rebound_transition.js";
import { SwipeableRowController } from "../controllers/swipeable_row_controller.js";
import { SwipeableRowStyleResolver } from "../styles/swipeable_row_style_resolver.js";

import type { ReactElement } from "react";

import type { SwipeAction } from "../types/swipe_action.js";
import type { SwipeableRowProps } from "../types/swipeable_row_props.js";
import type { SwipeableRowState } from "../types/swipeable_row_state.js";

export function SwipeableRow(props: SwipeableRowProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";
  const dirSign: -1 | 1 = isRtl ? -1 : 1;
  const gesturesConfig = config.interaction.gestures;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const contentRef = useRef<unknown>(null);

  const [state, controller] = useMvcController<SwipeableRowState, SwipeableRowController>(
    () => new SwipeableRowController(),
  );

  const isDisabled = props.disabled === true;
  const gesturesEnabled = gesturesConfig.enabled && !isDisabled;
  const leadingActions = props.leadingActions ?? EMPTY_SWIPE_ACTIONS;
  const trailingActions = props.trailingActions ?? EMPTY_SWIPE_ACTIONS;
  const hasLeading = leadingActions.length > 0;
  const hasTrailing = trailingActions.length > 0;
  const thresholdPx = props.thresholdPx ?? gesturesConfig.swipeThresholdPx;
  const velocityThreshold = props.velocityThreshold ?? gesturesConfig.swipeVelocityPxPerSec;
  const rubberBand = gesturesConfig.rubberBand;
  const { onSwipeCommit } = props;

  // Lasts until the content has slid back.
  const { isMounted: isSliding } = usePresence(state.offsetX !== 0, {
    elementRef: contentRef,
    exitDurationMs: LONGEST_REBOUND_MS,
  });
  const containerStyle = useMemo(
    () => SwipeableRowStyleResolver.resolveContainerStyle(props.style, isSliding),
    [isSliding, props.style],
  );

  const canSwipeTowardEnd = hasLeading || state.offsetX < 0;
  const canSwipeTowardStart = hasTrailing || state.offsetX > 0;
  const swipeDirections = useMemo(
    () =>
      gesturesEnabled
        ? SwipeGestureController.resolveDirections({
            axis: "horizontal",
            dirSign,
            allowPositive: canSwipeTowardEnd,
            allowNegative: canSwipeTowardStart,
          })
        : undefined,
    [canSwipeTowardEnd, canSwipeTowardStart, dirSign, gesturesEnabled],
  );

  const leadingCommitted = state.offsetX >= thresholdPx;
  const trailingCommitted = state.offsetX <= -thresholdPx;
  const revealProgress = Math.min(1, Math.abs(state.offsetX) / Math.max(1, thresholdPx));

  const renderActionButton = (
    action: SwipeAction,
    prefix: string,
    isCommitted: boolean,
    isHoverTray: boolean,
  ): ReactElement => {
    const tone = action.tone ?? "brand";
    const ramp = schemeTokens.ramps[tone];
    const iconScale = isHoverTray || reducedMotion ? 1 : 0.65 + 0.35 * revealProgress;
    return (
      <PressablePrimitive
        ariaLabel={action.label}
        disabled={isDisabled}
        key={action.id}
        onPress={() => {
          controller.executeAction(action, tactile.trigger);
        }}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: tokens.spacing["1"] ?? 4,
          paddingInline: tokens.spacing["3"] ?? 12,
          paddingBlock: tokens.spacing["1.5"] ?? 6,
          backgroundColor: ramp.step9,
          color: ramp.onSolid,
          borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
          ...BorderStyleResolver.resolveSolid(tokens, schemeTokens),
        }}
        testId={
          props.testId !== undefined ? `${props.testId}-${prefix}-action-${action.id}` : undefined
        }
        type="button"
      >
        {action.icon !== undefined ? (
          <Box
            ariaHidden
            as="span"
            style={{
              display: "inline-flex",
              alignItems: "center",
              transform: iconScale !== 1 ? `scale(${iconScale.toFixed(3)})` : undefined,
              transition:
                state.dragging || reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              animation:
                isCommitted && !reducedMotion
                  ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
            }}
          >
            <IconSlot icon={action.icon} size={TextScaleResolver.resolve(tokens, 18)} />
          </Box>
        ) : null}
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize: tokens.typography.xs.fontSize,
            lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
            color: ramp.onSolid,
            ...UiLabelStyleResolver.resolveButton(config),
          }}
        >
          {action.label}
        </TextPrimitive>
      </PressablePrimitive>
    );
  };

  // Once the row is swiped, the same actions show beside it.
  const showHoverTray =
    state.hovered && state.offsetX === 0 && !isDisabled && (hasLeading || hasTrailing);
  const visualOffsetX = state.offsetX * dirSign;

  return (
    <Box
      id={props.id}
      onKeyDown={(event) => {
        controller.handleKeyDown(event, {
          gesturesEnabled,
          isDisabled,
          isRtl,
          dirSign,
          leadingActions,
          trailingActions,
          thresholdPx,
          velocityThreshold,
          rubberBand,
          reducedMotion,
          contentNode: contentRef.current,
          onSwipeCommit,
          onTactile: tactile.trigger,
        });
      }}
      onLostPointerCapture={(event) => {
        controller.handlePointerCancel(event, {
          gesturesEnabled,
          isDisabled,
          isRtl,
          dirSign,
          leadingActions,
          trailingActions,
          thresholdPx,
          velocityThreshold,
          rubberBand,
          reducedMotion,
          contentNode: contentRef.current,
          onSwipeCommit,
          onTactile: tactile.trigger,
        });
      }}
      onPointerCancel={(event) => {
        controller.handlePointerCancel(event, {
          gesturesEnabled,
          isDisabled,
          isRtl,
          dirSign,
          leadingActions,
          trailingActions,
          thresholdPx,
          velocityThreshold,
          rubberBand,
          reducedMotion,
          contentNode: contentRef.current,
          onSwipeCommit,
          onTactile: tactile.trigger,
        });
      }}
      onPointerDown={(event) => {
        controller.handlePointerDown(event, gesturesEnabled);
      }}
      onPointerEnter={(event) => {
        controller.setHovered(event.pointerType !== "touch");
      }}
      onPointerLeave={() => {
        controller.setHovered(false);
        controller.handlePointerEnd(undefined, {
          gesturesEnabled,
          isDisabled,
          isRtl,
          dirSign,
          leadingActions,
          trailingActions,
          thresholdPx,
          velocityThreshold,
          rubberBand,
          reducedMotion,
          contentNode: contentRef.current,
          onSwipeCommit,
          onTactile: tactile.trigger,
        });
      }}
      onPointerMove={(event) => {
        controller.handlePointerMove(event, {
          gesturesEnabled,
          isDisabled,
          isRtl,
          dirSign,
          leadingActions,
          trailingActions,
          thresholdPx,
          velocityThreshold,
          rubberBand,
          reducedMotion,
          contentNode: contentRef.current,
          onSwipeCommit,
          onTactile: tactile.trigger,
        });
      }}
      onPointerUp={(event) => {
        controller.handlePointerEnd(event, {
          gesturesEnabled,
          isDisabled,
          isRtl,
          dirSign,
          leadingActions,
          trailingActions,
          thresholdPx,
          velocityThreshold,
          rubberBand,
          reducedMotion,
          contentNode: contentRef.current,
          onSwipeCommit,
          onTactile: tactile.trigger,
        });
      }}
      ref={props.ref}
      style={{
        ...containerStyle,
        touchAction: gesturesEnabled ? containerStyle.touchAction : undefined,
        userSelect: gesturesEnabled ? containerStyle.userSelect : undefined,
      }}
      swipeDirections={swipeDirections}
      tabIndex={isDisabled ? -1 : 0}
      testId={props.testId}
    >
      {hasLeading && state.offsetX > 0 ? (
        <Box
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            insetInlineStart: 0,
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
            paddingInline: tokens.spacing["2"] ?? 8,
            backgroundColor: schemeTokens.ramps[leadingActions[0]?.tone ?? "brand"].step3,
          }}
          testId={props.testId !== undefined ? `${props.testId}-leading-tray` : undefined}
        >
          {leadingActions.map((action, idx) =>
            renderActionButton(action, "leading", leadingCommitted && idx === 0, false),
          )}
        </Box>
      ) : null}

      {hasTrailing && state.offsetX < 0 ? (
        <Box
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            insetInlineEnd: 0,
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
            paddingInline: tokens.spacing["2"] ?? 8,
            backgroundColor: schemeTokens.ramps[trailingActions[0]?.tone ?? "danger"].step3,
          }}
          testId={props.testId !== undefined ? `${props.testId}-trailing-tray` : undefined}
        >
          {trailingActions.map((action, idx) =>
            renderActionButton(action, "trailing", trailingCommitted && idx === 0, false),
          )}
        </Box>
      ) : null}

      <Box
        ref={(el) => {
          contentRef.current = el;
        }}
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          // The actions behind the content would show through text and translucent cards.
          backgroundColor: isSliding ? BackdropColorResolver.resolve(schemeTokens) : "transparent",
          transform:
            visualOffsetX !== 0 ? `translate3d(${String(visualOffsetX)}px, 0, 0)` : undefined,
          transition: !state.dragging && !reducedMotion ? SWIPE_REBOUND_TRANSITION : "none",
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
      >
        <Box style={{ flex: 1, minWidth: 0 }}>{props.children}</Box>

        {showHoverTray ? (
          <Box
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              insetInlineEnd: 0,
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1.5"] ?? 6,
              paddingInlineStart: 28,
              paddingInlineEnd: tokens.spacing["2"] ?? 8,
              backgroundImage: `linear-gradient(to ${isRtl ? "left" : "right"}, transparent 0%, ${BackdropColorResolver.resolve(schemeTokens)} 32%)`,
            }}
            testId={props.testId !== undefined ? `${props.testId}-hover-tray` : undefined}
          >
            {leadingActions.map((action) =>
              renderActionButton(action, "hover-leading", false, true),
            )}
            {trailingActions.map((action) =>
              renderActionButton(action, "hover-trailing", false, true),
            )}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}
