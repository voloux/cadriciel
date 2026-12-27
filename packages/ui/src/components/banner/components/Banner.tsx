import { useCallback, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { ColorSpaceController, TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  BoxStyleResolver,
  ButtonRadiusResolver,
  FoldStyleResolver,
  FontWeightStyleResolver,
  IconSlot,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { BannerController } from "../controllers/banner_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BannerProps } from "../types/banner_props.js";
import type { BannerState } from "../types/banner_state.js";

export function Banner(props: BannerProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const { activeTokens: pageTokens } = useVolouxContext();
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [state, controller] = useMvcController<BannerState, BannerController>(
    () => new BannerController(),
  );

  const { dismissed, pressedBtn, hoveredBtn, focusedBtn } = state;
  const dismissCollapsible = useCollapsible({ open: !dismissed });
  const rootRef = useRef<unknown>(null);
  useFocusRecovery(rootRef);

  const tone = props.tone ?? "info";
  const emphasis = props.emphasis ?? "soft";
  const { activeTokens: contentTokens } = useSurfaceContent({ tier: "base", emphasis, tone });
  // The ink of a solid banner is part of the ramp that also fills it.
  const schemeTokens = emphasis === "solid" ? pageTokens : contentTokens;
  const ramp = schemeTokens.ramps[tone];
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const { onDismiss, onAction } = props;

  const handleDismiss = useCallback((): void => {
    tactile.trigger("impactLight");
    controller.dismiss();
    if (onDismiss !== undefined) {
      onDismiss();
    }
  }, [controller, onDismiss, tactile]);

  const handleAction = useCallback((): void => {
    tactile.trigger("selection");
    if (onAction !== undefined) {
      onAction();
    }
  }, [onAction, tactile]);

  const isDismissible = props.dismissible === true;
  const hasAction = props.actionLabel !== undefined && props.actionLabel.length > 0;
  const swipe = useSwipeGesture({
    axis: "horizontal",
    enabled: isDismissible && !dismissed,
    onSwipeCommit: () => {
      handleDismiss();
    },
  });

  const box = useMemo(() => BoxStyleResolver.split(props.style), [props.style]);
  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
      gap: (hasAction ? tokens.spacing["2"] : tokens.spacing["3"]) ?? 8,
      paddingInline: tokens.spacing["4"] ?? 16,
      paddingBlock: tokens.spacing["3"] ?? 12,
      ...BorderStyleResolver.resolveEdge(
        "Bottom",
        BorderStyleResolver.resolveWidth(tokens),
        emphasis === "solid"
          ? "transparent"
          : BorderStyleResolver.resolveColor(tokens, schemeTokens, ramp.step6),
      ),
      boxShadow: "none",
      boxSizing: "border-box",
    };
    return { ...base, ...box.surface };
  }, [tokens, schemeTokens, emphasis, ramp.step6, hasAction, box]);

  if (!dismissCollapsible.isMounted) {
    return null;
  }

  const pressedTransform = `scale(${String(config.interaction.press.scale)})`;

  // The surface fades itself. Below a box that fades, glass would lose its blur.
  let fadeStyle: PrimitiveStyle = {};
  if (!dismissCollapsible.isExpanded) {
    fadeStyle = { opacity: 0 };
  } else if (swipe.offsetPx !== 0) {
    fadeStyle = { opacity: Math.max(0.3, 1 - Math.abs(swipe.offsetPx) / 220), transition: "none" };
  }

  let actionBg = "transparent";
  if (hoveredBtn === "action") {
    actionBg =
      emphasis === "solid"
        ? ColorSpaceController.formatWithAlpha(
            ColorSpaceController.parseToOklch(ramp.onSolid),
            0.14,
          )
        : TonalFillResolver.resolve(schemeTokens, "medium", tone);
  }
  let dismissBg = "transparent";
  if (hoveredBtn === "dismiss" || focusedBtn === "dismiss") {
    dismissBg =
      emphasis === "solid"
        ? ColorSpaceController.formatWithAlpha(
            ColorSpaceController.parseToOklch(ramp.onSolid),
            0.16,
          )
        : TonalFillResolver.resolve(schemeTokens, "medium", tone);
  }

  return (
    <Box
      ref={rootRef}
      style={{
        display: "grid",
        gridTemplateRows: dismissCollapsible.isExpanded ? "1fr" : "0fr",
        transition: dismissCollapsible.containerStyle.transition,
        ...BoxStyleResolver.resolveFullWidth(box.outer),
        ...FoldStyleResolver.resolveOuter(dismissCollapsible.isExpanded, box.outer),
      }}
    >
      <Box style={FoldStyleResolver.resolveInner(dismissCollapsible.isSettled)}>
        <Box
          ariaLabel={props.ariaLabel}
          ariaLive="polite"
          id={props.id}
          onLostPointerCapture={isDismissible ? swipe.handlers.onLostPointerCapture : undefined}
          onPointerCancel={isDismissible ? swipe.handlers.onPointerCancel : undefined}
          onPointerDown={isDismissible ? swipe.handlers.onPointerDown : undefined}
          onPointerMove={isDismissible ? swipe.handlers.onPointerMove : undefined}
          onPointerUp={isDismissible ? swipe.handlers.onPointerUp : undefined}
          role="status"
          style={{
            width: "100%",
            touchAction: swipe.touchAction,
            transform:
              swipe.offsetPx !== 0 ? `translate3d(${String(swipe.offsetPx)}px, 0, 0)` : undefined,
            transition:
              !swipe.isSwiping && !isMotionReduced
                ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                : undefined,
          }}
          swipeDirections={swipe.swipeDirections}
          testId={props.testId}
        >
          <SurfaceFrame
            as="div"
            emphasis={emphasis}
            radius={0}
            style={{
              animation: !isMotionReduced
                ? "vx-slide-down var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                : undefined,
              ...frameStyle,
              ...fadeStyle,
            }}
            tier="base"
            tone={tone}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["3"] ?? 12,
                flex: 1,
                minWidth: 0,
              }}
            >
              <Box
                ariaHidden
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  flexShrink: 0,
                  color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                }}
              >
                {props.icon !== undefined ? (
                  <IconSlot icon={props.icon} size={TextScaleResolver.resolve(tokens, 18)} />
                ) : (
                  <Icon
                    name={BannerController.resolveBannerIcon(tone)}
                    size={TextScaleResolver.resolve(tokens, 18)}
                  />
                )}
              </Box>
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  // Without room beside the text, the action moves below it.
                  flexWrap: "wrap",
                  alignItems: "center",
                  flex: 1,
                  minWidth: 0,
                  columnGap: tokens.spacing["3"] ?? 12,
                  rowGap: tokens.spacing["2"] ?? 8,
                }}
              >
                <Box
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["0.5"] ?? 2,
                    flexGrow: 1,
                    flexShrink: 1,
                    flexBasis: TextScaleResolver.resolveRoom(tokens, 160),
                    minWidth: 0,
                  }}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                      fontWeight: FontWeightStyleResolver.resolve(
                        config.typography.weights.semibold,
                      ),
                      color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foreground,
                    }}
                  >
                    {props.title}
                  </TextPrimitive>
                  {props.description !== undefined && props.description.length > 0 ? (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily:
                          config.typography.fontFamily[config.typography.roles.ui].join(", "),
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                        color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                      }}
                    >
                      {props.description}
                    </TextPrimitive>
                  ) : null}
                </Box>
                {hasAction ? (
                  <PressablePrimitive
                    onBlur={() => {
                      controller.handleBlur("action");
                    }}
                    onFocus={() => {
                      controller.handleFocus("action", focusModality.shouldShowFocusRing());
                    }}
                    onHoverIn={() => {
                      controller.handleHoverIn("action");
                    }}
                    onHoverOut={() => {
                      controller.handleHoverOut("action");
                    }}
                    onPress={handleAction}
                    onPressIn={() => {
                      controller.handlePressIn("action");
                    }}
                    onPressOut={() => {
                      controller.handlePressOut("action");
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: TextScaleResolver.resolveRoom(tokens, 30),
                      paddingInline: tokens.spacing["2.5"] ?? 10,
                      paddingBlock: tokens.spacing["1"] ?? 4,
                      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                      ...BorderStyleResolver.resolve(tokens, schemeTokens, ramp.step8),
                      ...(emphasis === "solid" ? { borderColor: ramp.onSolid } : undefined),
                      outlineStyle: "none",
                      backgroundColor: actionBg,
                      boxShadow: focusedBtn === "action" ? focusRingShadow : undefined,
                      color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: FontWeightStyleResolver.resolve(
                        config.typography.weights.semibold,
                      ),
                      transform:
                        pressedBtn === "action" && !isMotionReduced ? pressedTransform : "scale(1)",
                      transition: !isMotionReduced
                        ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                        : undefined,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-action` : undefined}
                    type="button"
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily:
                          config.typography.fontFamily[config.typography.roles.ui].join(", "),
                        fontSize: tokens.typography.xs.fontSize,
                        fontWeight: FontWeightStyleResolver.resolve(
                          config.typography.weights.semibold,
                        ),
                        color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                        ...UiLabelStyleResolver.resolveButton(config),
                      }}
                    >
                      {props.actionLabel}
                    </TextPrimitive>
                  </PressablePrimitive>
                ) : null}
              </Box>
            </Box>
            {props.dismissible === true ? (
              <PressablePrimitive
                ariaLabel={`Dismiss ${props.title}`}
                onBlur={() => {
                  controller.handleBlur("dismiss");
                }}
                onFocus={() => {
                  controller.handleFocus("dismiss", focusModality.shouldShowFocusRing());
                }}
                onHoverIn={() => {
                  controller.handleHoverIn("dismiss");
                }}
                onHoverOut={() => {
                  controller.handleHoverOut("dismiss");
                }}
                onPress={handleDismiss}
                onPressIn={() => {
                  controller.handlePressIn("dismiss");
                }}
                onPressOut={() => {
                  controller.handlePressOut("dismiss");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  width: TextScaleResolver.resolveRoom(tokens, 28),
                  height: TextScaleResolver.resolveRoom(tokens, 28),
                  padding: 0,
                  borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                  borderWidth: 0,
                  outlineStyle: "none",
                  backgroundColor: dismissBg,
                  boxShadow: focusedBtn === "dismiss" ? focusRingShadow : undefined,
                  color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                  transform:
                    pressedBtn === "dismiss" && !isMotionReduced ? pressedTransform : "scale(1)",
                  transition: !isMotionReduced
                    ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                    : undefined,
                }}
                testId={props.testId !== undefined ? `${props.testId}-dismiss` : undefined}
                type="button"
              >
                <Icon name="x-lg" size="md" />
              </PressablePrimitive>
            ) : null}
          </SurfaceFrame>
        </Box>
      </Box>
    </Box>
  );
}
