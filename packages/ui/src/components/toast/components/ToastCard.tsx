import { useState } from "react";

import { useVolouxMessages } from "@voloux/ui/i18n";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import {
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  FirstLineStyleResolver,
  FontWeightStyleResolver,
  MinimumWidth,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { Spinner } from "../../spinner/index.js";
import { ToastController } from "../controllers/toast_controller.js";

import type { ReactElement } from "react";

import type { ToastCardProps } from "../types/toast_card_props.js";

export function ToastCard(props: ToastCardProps): ReactElement {
  const {
    item,
    entry,
    stackIndex = 0,
    stacked = false,
    isTopPosition,
    isDismissible,
    actionLabel,
    undoLabel,
    paused,
    reducedMotion,
    isRtl,
    useGpuCountdown,
    remainingPercent,
    focusRingShadow,
    toastAnimation,
    testId,
    onDismiss,
    onActionPress,
    onUndoPress,
    onPauseChange,
    onFocusWithinChange,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const { messages } = useVolouxMessages();
  const [hoveredControl, setHoveredControl] = useState<"action" | "undo" | "dismiss" | null>(null);
  const [focusedControl, setFocusedControl] = useState<"action" | "undo" | "dismiss" | null>(null);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const surfaceTone = ToastController.mapToneToSurfaceTone(item.tone);
  const { activeTokens: schemeTokens } = useSurfaceContent({
    tier: "overlay",
    emphasis: "soft",
    tone: surfaceTone,
  });
  const isAlert = item.tone === "danger";
  const ramp = schemeTokens.ramps[surfaceTone];
  const hasFiniteDuration = Number.isFinite(item.durationMs) && item.durationMs > 0;
  const hasAction = actionLabel !== undefined && actionLabel.length > 0;
  const hasUndo = entry?.onUndo !== undefined && undoLabel !== undefined && undoLabel.length > 0;

  const horizontalSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: isDismissible,
    onSwipeCommit: () => {
      onDismiss(item.id);
    },
  });

  const verticalSwipe = useSwipeGesture({
    axis: "vertical",
    enabled: isDismissible,
    allowNegative: isTopPosition,
    allowPositive: !isTopPosition,
    onSwipeCommit: () => {
      onDismiss(item.id);
    },
  });

  const titleLineHeight = tokens.typography.sm.lineHeight;
  const iconSize = TextScaleResolver.resolve(tokens, item.tone === "loading" ? 16 : 18);
  // Titles stay in line when a loading toast turns into a finished one.
  const iconRoom = TextScaleResolver.resolve(tokens, 18);
  const buttonSize = TextScaleResolver.resolveRoom(tokens, 28);
  const buttonOffset = FirstLineStyleResolver.resolveInFrame(titleLineHeight, buttonSize);
  const buttonPadding = tokens.spacing["2"] ?? 8;

  const isSwiping = horizontalSwipe.isSwiping || verticalSwipe.isSwiping;
  const offsetX = horizontalSwipe.offsetPx;
  const offsetY = verticalSwipe.offsetPx;
  const dragDistance = Math.max(Math.abs(offsetX), Math.abs(offsetY));

  let cardOpacity = 1;
  if (dragDistance > 0) {
    cardOpacity = Math.max(0.25, 1 - dragDistance / 200);
  } else if (paused) {
    cardOpacity = 0.98;
  }

  const isCollapsedStackCard = stacked && !paused && stackIndex > 0;
  const stackScale = isCollapsedStackCard ? Math.max(0.88, 1 - stackIndex * 0.04) : 1;
  let cardTransform: string | undefined;
  if (offsetX !== 0 || offsetY !== 0) {
    cardTransform = `translate3d(${String(offsetX)}px, ${String(offsetY)}px, 0)`;
  } else if (isCollapsedStackCard) {
    const collapseSign = isTopPosition ? -1 : 1;
    cardTransform = `translate3d(0, ${String(collapseSign * stackIndex * 8)}px, 0) scale(${String(stackScale)})`;
  }

  return (
    <Box
      onBlur={() => {
        onFocusWithinChange(item.id, false);
      }}
      onFocus={() => {
        onFocusWithinChange(item.id, true);
      }}
      onKeyDown={
        isDismissible
          ? (event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                onDismiss(item.id);
              }
            }
          : undefined
      }
      onLostPointerCapture={
        isDismissible
          ? (event) => {
              horizontalSwipe.handlers.onLostPointerCapture(event);
              verticalSwipe.handlers.onLostPointerCapture(event);
              onPauseChange(false);
            }
          : undefined
      }
      onPointerCancel={
        isDismissible
          ? (event) => {
              horizontalSwipe.handlers.onPointerCancel(event);
              verticalSwipe.handlers.onPointerCancel(event);
              onPauseChange(false);
            }
          : () => {
              onPauseChange(false);
            }
      }
      onPointerDown={
        isDismissible
          ? (event) => {
              onPauseChange(true);
              horizontalSwipe.handlers.onPointerDown(event);
              verticalSwipe.handlers.onPointerDown(event);
            }
          : () => {
              onPauseChange(true);
            }
      }
      onPointerLeave={() => {
        onPauseChange(false);
      }}
      onPointerMove={
        isDismissible
          ? (event) => {
              horizontalSwipe.handlers.onPointerMove(event);
              verticalSwipe.handlers.onPointerMove(event);
            }
          : undefined
      }
      onPointerUp={
        isDismissible
          ? (event) => {
              horizontalSwipe.handlers.onPointerUp(event);
              verticalSwipe.handlers.onPointerUp(event);
              onPauseChange(false);
            }
          : () => {
              onPauseChange(false);
            }
      }
      style={{
        width: "100%",
        touchAction: horizontalSwipe.swipeDirections === undefined ? undefined : "none",
        marginTop: isCollapsedStackCard ? -36 : undefined,
        transform: cardTransform,
        opacity: cardOpacity,
        transition:
          !isSwiping && !reducedMotion
            ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), margin-top var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
            : undefined,
        animation: toastAnimation,
      }}
    >
      <SurfaceFrame
        emphasis="soft"
        radius={ComponentTokenOverrideResolver.parseRadiusToken(
          config.defaults.tokens.toastRadius,
          tokens.radii.md,
        )}
        role={isAlert ? "alert" : "status"}
        style={{
          position: "relative",
          overflow: "hidden",
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          gap: tokens.spacing["3"] ?? 12,
          padding: tokens.spacing["3"] ?? 12,
          width: "100%",
          boxSizing: "border-box",
        }}
        testID={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
        tier="overlay"
        tone={surfaceTone}
      >
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            justifyContent: "center",
            flexShrink: 0,
            width: iconRoom,
            ...FirstLineStyleResolver.resolveInFrame(titleLineHeight, iconSize),
            color: ramp.step11,
            animation:
              !reducedMotion && item.tone === "success"
                ? "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                : undefined,
          }}
        >
          {item.tone === "loading" ? (
            <Spinner size={iconSize} tone={surfaceTone} />
          ) : (
            <Icon name={ToastController.resolveToastIcon(item.tone)} size={iconSize} />
          )}
        </Box>
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            // Without room beside the text, the actions move below it.
            flexWrap: "wrap",
            alignItems: "flex-start",
            flex: 1,
            minWidth: 0,
            columnGap: tokens.spacing["3"] ?? 12,
            rowGap:
              hasAction || hasUndo ? (tokens.spacing["1"] ?? 4) - buttonOffset.marginBlock : 0,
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
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                color: schemeTokens.foreground,
              }}
            >
              {item.title}
            </TextPrimitive>
            {item.description !== undefined && item.description.length > 0 ? (
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  color: schemeTokens.foregroundMuted,
                  textWrap: config.typography.textWrapBody,
                }}
              >
                {item.description}
              </TextPrimitive>
            ) : null}
          </Box>
          {hasAction || hasUndo ? (
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                columnGap: tokens.spacing["3"] ?? 12,
                ...buttonOffset,
                // Below the text, the label of the first button lines up with it.
                marginInlineStart: -buttonPadding,
              }}
            >
              {hasAction ? (
                <PressablePrimitive
                  onBlur={() => {
                    setFocusedControl((prev) => (prev === "action" ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedControl(focusModality.shouldShowFocusRing() ? "action" : null);
                  }}
                  onHoverIn={() => {
                    setHoveredControl("action");
                  }}
                  onHoverOut={() => {
                    setHoveredControl((prev) => (prev === "action" ? null : prev));
                  }}
                  onPress={() => {
                    onActionPress(item.id, entry);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: buttonSize,
                    paddingInline: buttonPadding,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor:
                      hoveredControl === "action"
                        ? TonalFillResolver.resolve(schemeTokens, "medium", surfaceTone)
                        : "transparent",
                    boxShadow: focusedControl === "action" ? focusRingShadow : undefined,
                    color: ramp.step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                    transition: !reducedMotion
                      ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={testId !== undefined ? `${testId}-action-${item.id}` : undefined}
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
                      color: ramp.step11,
                      ...UiLabelStyleResolver.resolveButton(config),
                    }}
                  >
                    {actionLabel}
                  </TextPrimitive>
                </PressablePrimitive>
              ) : null}
              {hasUndo ? (
                <PressablePrimitive
                  onBlur={() => {
                    setFocusedControl((prev) => (prev === "undo" ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedControl(focusModality.shouldShowFocusRing() ? "undo" : null);
                  }}
                  onHoverIn={() => {
                    setHoveredControl("undo");
                  }}
                  onHoverOut={() => {
                    setHoveredControl((prev) => (prev === "undo" ? null : prev));
                  }}
                  onPress={() => {
                    onUndoPress?.(item.id, entry);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    height: buttonSize,
                    paddingInline: buttonPadding,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor:
                      hoveredControl === "undo"
                        ? TonalFillResolver.resolve(schemeTokens, "medium", surfaceTone)
                        : "transparent",
                    boxShadow: focusedControl === "undo" ? focusRingShadow : undefined,
                    color: ramp.step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                    transition: !reducedMotion
                      ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={testId !== undefined ? `${testId}-undo-${item.id}` : undefined}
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
                      color: ramp.step11,
                      ...UiLabelStyleResolver.resolveButton(config),
                    }}
                  >
                    {undoLabel}
                  </TextPrimitive>
                </PressablePrimitive>
              ) : null}
            </Box>
          ) : null}
        </Box>
        {isDismissible ? (
          <PressablePrimitive
            ariaLabel={`${messages.dismiss} ${item.title}`}
            onBlur={() => {
              setFocusedControl((prev) => (prev === "dismiss" ? null : prev));
            }}
            onFocus={() => {
              setFocusedControl(focusModality.shouldShowFocusRing() ? "dismiss" : null);
            }}
            onHoverIn={() => {
              setHoveredControl("dismiss");
            }}
            onHoverOut={() => {
              setHoveredControl((prev) => (prev === "dismiss" ? null : prev));
            }}
            onPress={() => {
              onDismiss(item.id);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: buttonSize,
              flexShrink: 0,
              height: buttonSize,
              ...buttonOffset,
              marginInlineStart: "auto",
              padding: 0,
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              borderWidth: 0,
              outlineStyle: "none",
              backgroundColor:
                hoveredControl === "dismiss" || focusedControl === "dismiss"
                  ? TonalFillResolver.resolve(schemeTokens)
                  : "transparent",
              boxShadow: focusedControl === "dismiss" ? focusRingShadow : undefined,
              color: schemeTokens.foregroundMuted,
              transition: !reducedMotion
                ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                : undefined,
            }}
            testId={testId !== undefined ? `${testId}-dismiss-${item.id}` : undefined}
            type="button"
          >
            <Icon name="x-lg" size="sm" />
          </PressablePrimitive>
        ) : null}
        {hasFiniteDuration ? (
          <Box
            ariaHidden
            // The bar begins again with the time of a new text.
            key={ToastController.describeContent(item)}
            style={{
              position: "absolute",
              insetInline: 0,
              bottom: 0,
              height: 2,
              backgroundColor: "transparent",
            }}
          >
            <Box
              style={
                useGpuCountdown
                  ? {
                      height: "100%",
                      width: "100%",
                      transformOrigin: isRtl ? "right center" : "left center",
                      backgroundColor: ramp.step9,
                      animation: reducedMotion
                        ? undefined
                        : `vx-countdown-x ${String(item.durationMs)}ms linear 0ms 1 normal forwards ${paused ? "paused" : "running"}`,
                    }
                  : {
                      height: "100%",
                      width: `${String(remainingPercent)}%`,
                      backgroundColor: ramp.step9,
                      transition: paused || reducedMotion ? undefined : "width 100ms linear",
                    }
              }
              testId={testId !== undefined ? `${testId}-progress-${item.id}` : undefined}
            />
          </Box>
        ) : null}
      </SurfaceFrame>
      <MinimumWidth width={280} />
    </Box>
  );
}
