import { useMvcController } from "@voloux/ui/core";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { CornerRadiusResolver, TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useResizeHandle } from "../../../hooks/use-resize-handle/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  FontWeightStyleResolver,
  MicroTextStyleResolver,
} from "../../../shared/index.js";
import { ScheduleEventBlockController } from "../controllers/schedule_event_block_controller.js";
import { formatScheduleTime } from "../utils/format_schedule_time.js";
import { snapScheduleMinutes } from "../utils/snap_schedule_minutes.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ScheduleEventBlockProps } from "../types/schedule_event_block_props.js";
import type { ScheduleEventBlockState } from "../types/schedule_event_block_state.js";

export function ScheduleEventBlock(props: ScheduleEventBlockProps): ReactElement | null {
  const {
    event,
    startMinutes,
    endMinutes,
    totalMinutesSpan,
    gridHeight,
    snapInterval,
    leftPct,
    widthPct,
    eventTone,
    isHovered,
    isRtl,
    isWeekView,
    dayCount,
    daySpacing,
    daysRef,
    blockRef,
    reducedMotion,
    eventHoverShadow,
    prefix,
    onMovingChange,
    onLeaveDay,
    onHoverIn,
    onHoverOut,
    onSelect,
    onMoveEvent,
    onResizeEvent,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();

  const durationMinutes = Math.max(snapInterval, event.endMinutes - event.startMinutes);
  const pxPerMinute = gridHeight / Math.max(1, totalMinutesSpan);
  const minDurationPx = Math.max(16, snapInterval * pxPerMinute);
  const maxDurationMinutes = Math.max(snapInterval, endMinutes - event.startMinutes);
  const maxDurationPx = Math.max(minDurationPx, maxDurationMinutes * pxPerMinute);

  const [blockState, blockController] = useMvcController<
    ScheduleEventBlockState,
    ScheduleEventBlockController
  >(() => new ScheduleEventBlockController());

  const activeStart = blockState.liveStartMinutes ?? event.startMinutes;
  const activeDuration = blockState.liveDurationMinutes ?? durationMinutes;
  const activeEnd = activeStart + activeDuration;

  const resizeHandle = useResizeHandle({
    orientation: "vertical",
    size: activeDuration * pxPerMinute,
    defaultSize: durationMinutes * pxPerMinute,
    minSize: minDurationPx,
    maxSize: maxDurationPx,
    step: Math.max(4, Math.round(snapInterval * pxPerMinute)),
    enabled: onResizeEvent !== undefined,
    formatHud: (nextPx) => {
      const snappedDur = Math.max(
        snapInterval,
        Math.min(maxDurationMinutes, snapScheduleMinutes(nextPx / pxPerMinute, snapInterval)),
      );
      return `${formatScheduleTime(activeStart)}–${formatScheduleTime(activeStart + snappedDur)}`;
    },
    onSizeChange: (nextPx) => {
      const snappedDur = Math.max(
        snapInterval,
        Math.min(maxDurationMinutes, snapScheduleMinutes(nextPx / pxPerMinute, snapInterval)),
      );
      blockController.setLiveDurationMinutes(snappedDur);
    },
    onResizeEnd: () => {
      const nextDuration = blockController.finishResize(durationMinutes);
      if (nextDuration !== null) {
        onResizeEvent?.(event.id, nextDuration);
      }
    },
  });

  const clampedStart = Math.max(startMinutes, activeStart);
  const clampedEnd = Math.min(endMinutes, activeEnd);
  if (clampedEnd <= clampedStart) {
    return null;
  }

  const topPx = ((clampedStart - startMinutes) / totalMinutesSpan) * gridHeight;
  const heightPx = Math.max(
    TextScaleResolver.resolveRoom(tokens, 20),
    ((clampedEnd - clampedStart) / totalMinutesSpan) * gridHeight,
  );
  const showHud = blockState.isMoving || resizeHandle.showHud;
  const padding = tokens.spacing["1.5"] ?? 6;
  const titleLineHeight = tokens.typography.xs.lineHeight;
  // The title of a short event gets the room it needs and stands in the middle of the block.
  const roomAroundTitle = heightPx - titleLineHeight - 2 * BorderStyleResolver.resolveWidth(tokens);
  const paddingBlock = Math.max(0, Math.min(padding, Math.floor(roomAroundTitle / 2)));

  let blockZIndex = 1;
  if (blockState.isMoving || resizeHandle.isResizing) {
    blockZIndex = 4;
  } else if (isHovered) {
    blockZIndex = 2;
  }

  let blockCursor: PrimitiveStyle["cursor"] = "pointer";
  if (onMoveEvent !== undefined) {
    blockCursor = blockState.isMoving ? "grabbing" : "grab";
  }

  return (
    <Box
      onLostPointerCapture={
        onMoveEvent !== undefined
          ? (pointerEvent) => {
              blockController.handleMovePointerCancel(pointerEvent, {
                eventId: event.id,
                isWeekView,
                onMoveEvent,
                onMovingChange,
              });
            }
          : undefined
      }
      onPointerCancel={
        onMoveEvent !== undefined
          ? (pointerEvent) => {
              blockController.handleMovePointerCancel(pointerEvent, {
                eventId: event.id,
                isWeekView,
                onMoveEvent,
                onMovingChange,
              });
            }
          : undefined
      }
      onPointerDown={
        onMoveEvent !== undefined
          ? (pointerEvent) => {
              blockController.handleMovePointerDown(pointerEvent, {
                gesturesEnabled: config.interaction.gestures.enabled,
                hasOnMoveEvent: true,
                event,
                dayShare: widthPct / 100,
                daySpacing,
                daysNode: daysRef.current,
                isRtl,
              });
            }
          : undefined
      }
      onPointerMove={
        onMoveEvent !== undefined
          ? (pointerEvent) => {
              blockController.handleMovePointerMove(pointerEvent, {
                pxPerMinute,
                startMinutes,
                endMinutes,
                durationMinutes,
                snapInterval,
                isWeekView,
                dayCount,
                isRtl,
                autoScrollEdgePx: config.interaction.dragAndDrop.autoScrollEdgePx,
                onMovingChange,
                onHaptic: tactile.trigger,
              });
            }
          : undefined
      }
      onPointerUp={
        onMoveEvent !== undefined
          ? (pointerEvent) => {
              blockController.handleMovePointerEnd(pointerEvent, {
                eventId: event.id,
                isWeekView,
                onMoveEvent,
                onMovingChange,
              });
            }
          : undefined
      }
      style={{
        position: "absolute",
        top: topPx,
        height: heightPx,
        insetInlineStart: `${String(leftPct)}%`,
        width: `${String(widthPct)}%`,
        zIndex: blockZIndex,
        touchAction: onMoveEvent !== undefined ? "none" : undefined,
        transform:
          blockState.liveShiftPx === 0
            ? undefined
            : `translateX(${String(blockState.liveShiftPx)}px)`,
      }}
    >
      <PressablePrimitive
        onHoverIn={onHoverIn}
        onHoverOut={onHoverOut}
        onKeyDown={(keyEvent) => {
          blockController.handleEventKeyDown(keyEvent, {
            event,
            startMinutes,
            endMinutes,
            durationMinutes,
            maxDurationMinutes,
            snapInterval,
            isWeekView,
            dayCount,
            isRtl,
            onMoveEvent,
            onResizeEvent,
            onLeaveDay,
            onHaptic: tactile.trigger,
          });
        }}
        onPress={() => {
          blockController.handleSelect(event, onSelect);
        }}
        ref={blockRef}
        style={{
          width: "100%",
          height: "100%",
          paddingBlock,
          paddingInline: padding,
          borderRadius: CornerRadiusResolver.fit(tokens.radii.sm, padding),
          ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.ramps[eventTone].step7),
          backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", eventTone),
          color: schemeTokens.ramps[eventTone].step11,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "flex-start",
          overflow: "hidden",
          boxSizing: "border-box",
          textAlign: "start",
          cursor: blockCursor,
          transform:
            isHovered && !blockState.isMoving && !reducedMotion
              ? "translateY(-1px)"
              : "translateY(0)",
          boxShadow: isHovered || blockState.isMoving ? eventHoverShadow : undefined,
          transition:
            !blockState.isMoving && !resizeHandle.isResizing && !reducedMotion
              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
              : undefined,
        }}
        testId={prefix !== undefined ? `${prefix}event-${event.id}` : undefined}
        type="button"
      >
        <TextPrimitive
          as="span"
          style={{
            maxWidth: "100%",
            fontSize: tokens.typography.xs.fontSize,
            lineHeight: `${String(titleLineHeight)}px`,
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
          }}
        >
          {event.title}
        </TextPrimitive>
      </PressablePrimitive>

      {onResizeEvent !== undefined ? (
        <Box
          ariaLabel={`Resize duration of ${event.title}`}
          onDoubleClick={resizeHandle.handlers.onDoubleClick}
          onKeyDown={resizeHandle.handlers.onKeyDown}
          onLostPointerCapture={(pointerEvent) => {
            blockController.handleResizeCancel(pointerEvent);
            resizeHandle.handlers.onLostPointerCapture(pointerEvent);
          }}
          onPointerCancel={(pointerEvent) => {
            blockController.handleResizeCancel(pointerEvent);
            resizeHandle.handlers.onPointerCancel(pointerEvent);
          }}
          onPointerDown={(pointerEvent) => {
            pointerEvent.stopPropagation();
            resizeHandle.handlers.onPointerDown(pointerEvent);
          }}
          onPointerMove={(pointerEvent) => {
            pointerEvent.stopPropagation();
            resizeHandle.handlers.onPointerMove(pointerEvent);
          }}
          onPointerUp={(pointerEvent) => {
            pointerEvent.stopPropagation();
            resizeHandle.handlers.onPointerUp(pointerEvent);
          }}
          role="separator"
          style={{
            position: "absolute",
            left: 4,
            right: 4,
            bottom: 0,
            height: 8,
            cursor: "ns-resize",
            touchAction: "none",
          }}
          tabIndex={0}
          testId={prefix !== undefined ? `${prefix}event-resize-${event.id}` : undefined}
        />
      ) : null}

      {showHud ? (
        <Box
          ariaLive="polite"
          role="status"
          style={{
            position: "absolute",
            top: -22,
            insetInlineStart: 0,
            paddingInline: tokens.spacing["1.5"] ?? 6,
            paddingBlock: tokens.spacing["0.5"] ?? 2,
            borderRadius: tokens.radii.sm,
            backgroundColor: schemeTokens.ramps.neutral.step12,
            pointerEvents: "none",
            whiteSpace: "nowrap",
            zIndex: 6,
          }}
          testId={prefix !== undefined ? `${prefix}event-hud-${event.id}` : undefined}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.mono.join(", "),
              fontSize: MicroTextStyleResolver.resolveFontSize(tokens),
              fontVariantNumeric: "tabular-nums",
              color: schemeTokens.ramps.neutral.step1,
            }}
          >
            {`${formatScheduleTime(activeStart)}–${formatScheduleTime(activeEnd)}`}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
