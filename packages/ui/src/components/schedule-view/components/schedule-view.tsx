import { useCallback, useMemo, useRef, useState } from "react";

import { partitionScheduleOverlaps } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  resolveSurfaceRecipe,
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { defaultScheduleDays } from "../constants/default-schedule-days.js";
import { formatScheduleTime } from "../utils/format-schedule-time.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ScheduleEvent } from "../types/schedule-event.js";
import type { ScheduleViewMode } from "../types/schedule-view-mode.js";
import type { ScheduleViewProps } from "../types/schedule-view-props.js";

const VIEW_MODES: ReadonlyArray<{ readonly id: ScheduleViewMode; readonly label: string }> = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "agenda", label: "Agenda" },
];

const SUNDAY_FIRST_DAYS: readonly string[] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface SchedulePointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly stopPropagation?: (() => void) | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => {
          readonly top: number;
          readonly width: number;
          readonly height: number;
        };
      }
    | undefined;
}

interface ScheduleEventKeyEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly preventDefault: () => void;
}

interface EventMoveSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly initialStartMinutes: number;
  readonly initialDayIndex: number;
  readonly colWidth: number;
  moved: boolean;
  lastStartMinutes: number;
  lastDayIndex: number;
}

interface CreateDragState {
  readonly pointerId: number;
  readonly dayIndex: number;
  readonly anchorMinutes: number;
  readonly currentMinutes: number;
  readonly gridTop: number;
  readonly gridHeight: number;
  dragged: boolean;
}

function resolveCurrentDayOfWeek(): number {
  return new Date().getDay();
}

function snapMinutes(raw: number, snapInterval: number): number {
  const safeSnap = Math.max(1, snapInterval);
  return Math.round(raw / safeSnap) * safeSnap;
}

interface ScheduleEventBlockProps {
  readonly event: ScheduleEvent;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly totalMinutesSpan: number;
  readonly gridHeight: number;
  readonly snapInterval: number;
  readonly leftPct: number;
  readonly widthPct: number;
  readonly eventTone: SemanticTone;
  readonly isHovered: boolean;
  readonly isRtl: boolean;
  readonly isWeekView: boolean;
  readonly dayCount: number;
  readonly reducedMotion: boolean;
  readonly eventHoverShadow: string | undefined;
  readonly prefix: string | undefined;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onSelect: (event: ScheduleEvent) => void;
  readonly onMoveEvent:
    | ((eventId: string, nextStartMinutes: number, nextDayIndex?: number) => void)
    | undefined;
  readonly onResizeEvent: ((eventId: string, nextDurationMinutes: number) => void) | undefined;
}

function ScheduleEventBlock(blockProps: ScheduleEventBlockProps): ReactElement | null {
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
    reducedMotion,
    eventHoverShadow,
    prefix,
    onHoverIn,
    onHoverOut,
    onSelect,
    onMoveEvent,
    onResizeEvent,
  } = blockProps;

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

  const [liveStartMinutes, setLiveStartMinutes] = useState<number | null>(null);
  const [liveDurationMinutes, setLiveDurationMinutes] = useState<number | null>(null);
  const [isMoving, setIsMoving] = useState<boolean>(false);

  const moveSessionRef = useRef<EventMoveSession | null>(null);
  const suppressSelectRef = useRef<boolean>(false);

  const activeStart = liveStartMinutes ?? event.startMinutes;
  const activeDuration = liveDurationMinutes ?? durationMinutes;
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
        Math.min(maxDurationMinutes, snapMinutes(nextPx / pxPerMinute, snapInterval)),
      );
      return `${formatScheduleTime(activeStart)}–${formatScheduleTime(activeStart + snappedDur)}`;
    },
    onSizeChange: (nextPx) => {
      const snappedDur = Math.max(
        snapInterval,
        Math.min(maxDurationMinutes, snapMinutes(nextPx / pxPerMinute, snapInterval)),
      );
      setLiveDurationMinutes(snappedDur);
    },
    onResizeEnd: (finalPx) => {
      const snappedDur = Math.max(
        snapInterval,
        Math.min(maxDurationMinutes, snapMinutes(finalPx / pxPerMinute, snapInterval)),
      );
      setLiveDurationMinutes(null);
      onResizeEvent?.(event.id, snappedDur);
    },
  });

  const handleMovePointerDown = useCallback(
    (pointerEvent: SchedulePointerEvent): void => {
      suppressSelectRef.current = false;
      if (onMoveEvent === undefined || !config.interaction.gestures.enabled) {
        return;
      }
      pointerEvent.stopPropagation?.();
      const rect = pointerEvent.currentTarget?.getBoundingClientRect?.();
      moveSessionRef.current = {
        pointerId: pointerEvent.pointerId ?? 0,
        startX: pointerEvent.clientX,
        startY: pointerEvent.clientY,
        initialStartMinutes: event.startMinutes,
        initialDayIndex: event.dayIndex ?? 0,
        colWidth: rect !== undefined && rect.width > 0 ? rect.width : 120,
        moved: false,
        lastStartMinutes: event.startMinutes,
        lastDayIndex: event.dayIndex ?? 0,
      };
    },
    [config.interaction.gestures.enabled, event.dayIndex, event.startMinutes, onMoveEvent],
  );

  const handleMovePointerLeave = useCallback((): void => {
    const session = moveSessionRef.current;
    if (session !== null && !session.moved) {
      moveSessionRef.current = null;
    }
  }, []);

  const handleMovePointerMove = useCallback(
    (pointerEvent: SchedulePointerEvent): void => {
      const session = moveSessionRef.current;
      if (session === null || session.pointerId !== pointerEvent.pointerId) {
        return;
      }
      pointerEvent.stopPropagation?.();
      const dy = pointerEvent.clientY - session.startY;
      const dx = pointerEvent.clientX - session.startX;
      if (!session.moved) {
        if (Math.hypot(dx, dy) < 4) {
          return;
        }
        session.moved = true;
        safeSetPointerCapture(pointerEvent.currentTarget, session.pointerId);
        setIsMoving(true);
        tactile.trigger("dragStart");
      }

      const deltaMin = dy / Math.max(0.01, pxPerMinute);
      const maxStart = Math.max(startMinutes, endMinutes - durationMinutes);
      const nextStart = Math.max(
        startMinutes,
        Math.min(maxStart, snapMinutes(session.initialStartMinutes + deltaMin, snapInterval)),
      );

      let nextDay = session.initialDayIndex;
      if (isWeekView && dayCount > 1) {
        const daySign = isRtl ? -1 : 1;
        const colDelta = Math.round((dx * daySign) / Math.max(24, session.colWidth));
        nextDay = Math.max(0, Math.min(dayCount - 1, session.initialDayIndex + colDelta));
      }

      if (nextStart !== session.lastStartMinutes || nextDay !== session.lastDayIndex) {
        session.lastStartMinutes = nextStart;
        session.lastDayIndex = nextDay;
        setLiveStartMinutes(nextStart);
        tactile.trigger("snap");
      }
    },
    [
      dayCount,
      durationMinutes,
      endMinutes,
      isRtl,
      isWeekView,
      pxPerMinute,
      snapInterval,
      startMinutes,
      tactile,
    ],
  );

  const handleMovePointerEnd = useCallback(
    (pointerEvent: SchedulePointerEvent): void => {
      const session = moveSessionRef.current;
      if (session === null || session.pointerId !== pointerEvent.pointerId) {
        return;
      }
      pointerEvent.stopPropagation?.();
      safeReleasePointerCapture(pointerEvent.currentTarget, pointerEvent.pointerId);
      moveSessionRef.current = null;
      setIsMoving(false);
      setLiveStartMinutes(null);

      if (session.moved) {
        suppressSelectRef.current = true;
        if (
          session.lastStartMinutes !== session.initialStartMinutes ||
          session.lastDayIndex !== session.initialDayIndex
        ) {
          onMoveEvent?.(
            event.id,
            session.lastStartMinutes,
            isWeekView ? session.lastDayIndex : undefined,
          );
        }
      }
    },
    [event.id, isWeekView, onMoveEvent],
  );

  const handleEventKeyDown = useCallback(
    (keyEvent: ScheduleEventKeyEvent): void => {
      suppressSelectRef.current = false;
      if (keyEvent.shiftKey === true && onResizeEvent !== undefined) {
        if (keyEvent.key === "ArrowDown") {
          keyEvent.preventDefault();
          const nextDur = Math.min(maxDurationMinutes, durationMinutes + snapInterval);
          tactile.trigger(nextDur === durationMinutes ? "boundary" : "snap");
          onResizeEvent(event.id, nextDur);
          return;
        }
        if (keyEvent.key === "ArrowUp") {
          keyEvent.preventDefault();
          const nextDur = Math.max(snapInterval, durationMinutes - snapInterval);
          tactile.trigger(nextDur === durationMinutes ? "boundary" : "snap");
          onResizeEvent(event.id, nextDur);
          return;
        }
      }
      if (onMoveEvent !== undefined) {
        const maxStart = Math.max(startMinutes, endMinutes - durationMinutes);
        if (keyEvent.key === "ArrowDown") {
          keyEvent.preventDefault();
          const nextStart = Math.min(maxStart, event.startMinutes + snapInterval);
          tactile.trigger(nextStart === event.startMinutes ? "boundary" : "snap");
          onMoveEvent(event.id, nextStart, event.dayIndex);
          return;
        }
        if (keyEvent.key === "ArrowUp") {
          keyEvent.preventDefault();
          const nextStart = Math.max(startMinutes, event.startMinutes - snapInterval);
          tactile.trigger(nextStart === event.startMinutes ? "boundary" : "snap");
          onMoveEvent(event.id, nextStart, event.dayIndex);
          return;
        }
        if (isWeekView && (keyEvent.key === "ArrowLeft" || keyEvent.key === "ArrowRight")) {
          keyEvent.preventDefault();
          const delta = (keyEvent.key === "ArrowRight" ? 1 : -1) * (isRtl ? -1 : 1);
          const currentDay = event.dayIndex ?? 0;
          const nextDay = Math.max(0, Math.min(dayCount - 1, currentDay + delta));
          tactile.trigger(nextDay === currentDay ? "boundary" : "snap");
          onMoveEvent(event.id, event.startMinutes, nextDay);
        }
      }
    },
    [
      dayCount,
      durationMinutes,
      endMinutes,
      event.dayIndex,
      event.id,
      event.startMinutes,
      isRtl,
      isWeekView,
      maxDurationMinutes,
      onMoveEvent,
      onResizeEvent,
      snapInterval,
      startMinutes,
      tactile,
    ],
  );

  const clampedStart = Math.max(startMinutes, activeStart);
  const clampedEnd = Math.min(endMinutes, activeEnd);
  if (clampedEnd <= clampedStart) {
    return null;
  }

  const topPx = ((clampedStart - startMinutes) / totalMinutesSpan) * gridHeight;
  const heightPx = Math.max(20, ((clampedEnd - clampedStart) / totalMinutesSpan) * gridHeight);
  const showHud = isMoving || resizeHandle.showHud;

  let blockZIndex = 1;
  if (isMoving || resizeHandle.isResizing) {
    blockZIndex = 4;
  } else if (isHovered) {
    blockZIndex = 2;
  }

  let blockCursor: PrimitiveStyle["cursor"] = "pointer";
  if (onMoveEvent !== undefined) {
    blockCursor = isMoving ? "grabbing" : "grab";
  }

  return (
    <Box
      onLostPointerCapture={onMoveEvent !== undefined ? handleMovePointerEnd : undefined}
      onPointerCancel={onMoveEvent !== undefined ? handleMovePointerEnd : undefined}
      onPointerDown={onMoveEvent !== undefined ? handleMovePointerDown : undefined}
      onPointerLeave={onMoveEvent !== undefined ? handleMovePointerLeave : undefined}
      onPointerMove={onMoveEvent !== undefined ? handleMovePointerMove : undefined}
      onPointerUp={onMoveEvent !== undefined ? handleMovePointerEnd : undefined}
      style={{
        position: "absolute",
        top: topPx,
        height: heightPx,
        insetInlineStart: `${String(leftPct)}%`,
        width: `${String(widthPct)}%`,
        zIndex: blockZIndex,
      }}
    >
      <PressablePrimitive
        onHoverIn={onHoverIn}
        onHoverOut={onHoverOut}
        onKeyDown={handleEventKeyDown}
        onPress={() => {
          if (suppressSelectRef.current) {
            suppressSelectRef.current = false;
            return;
          }
          onSelect(event);
        }}
        style={{
          width: "100%",
          height: "100%",
          padding: tokens.spacing["1.5"] ?? 6,
          borderRadius: tokens.radii.sm,
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: schemeTokens.ramps[eventTone].step7,
          backgroundColor: schemeTokens.ramps[eventTone].step3,
          color: schemeTokens.ramps[eventTone].step11,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "flex-start",
          overflow: "hidden",
          boxSizing: "border-box",
          textAlign: "start",
          cursor: blockCursor,
          touchAction: onMoveEvent !== undefined ? "none" : undefined,
          transform:
            isHovered && !isMoving && !reducedMotion ? "translateY(-1px)" : "translateY(0)",
          boxShadow: isHovered || isMoving ? eventHoverShadow : undefined,
          transition:
            !isMoving && !resizeHandle.isResizing && !reducedMotion
              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
              : undefined,
        }}
        testId={prefix !== undefined ? `${prefix}event-${event.id}` : undefined}
        type="button"
      >
        <TextPrimitive
          as="span"
          style={{
            fontSize: tokens.typography.xs.fontSize,
            fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
          onLostPointerCapture={resizeHandle.handlers.onLostPointerCapture}
          onPointerCancel={resizeHandle.handlers.onPointerCancel}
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
            paddingInline: 6,
            paddingBlock: 2,
            borderRadius: tokens.radii.sm,
            backgroundColor: schemeTokens.scrim,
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
              fontSize: 10,
              fontVariantNumeric: "tabular-nums",
              color: "#FAFAFA",
            }}
          >
            {`${formatScheduleTime(activeStart)}–${formatScheduleTime(activeEnd)}`}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );
}

export function ScheduleView(props: ScheduleViewProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const isRtl = config.layout.direction === "rtl";

  const isViewControlled = props.view !== undefined;
  const [internalView, setInternalView] = useState<ScheduleViewMode>(props.defaultView ?? "day");
  // Read once per mount instead of once per module load, so a long-lived page picks up the new
  // weekday the next time the view mounts.
  const currentDayOfWeek = useMemo(() => resolveCurrentDayOfWeek(), []);
  const activeView = isViewControlled ? (props.view ?? "day") : internalView;
  const [activeDayIndex, setActiveDayIndex] = useState<number>(0);
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);
  const [focusedTabIdx, setFocusedTabIdx] = useState<number | null>(null);
  const [createDrag, setCreateDrag] = useState<CreateDragState | null>(null);

  const tabRefs = useRef<unknown[]>([]);
  const createDragRef = useRef<CreateDragState | null>(null);
  const suppressSlotClickRef = useRef<boolean>(false);

  const startHour = Math.max(0, Math.min(23, Math.floor(props.startHour ?? 8)));
  const endHour = Math.max(startHour + 1, Math.min(24, Math.floor(props.endHour ?? 18)));
  const slotHeight = Math.max(24, props.slotHeight ?? 48);
  const snapInterval = props.snapIntervalMinutes ?? 15;
  const tone = props.tone ?? "brand";
  const firstDayOfWeek = config.defaults.date.firstDayOfWeek;
  const dayLabels = useMemo<readonly string[]>(() => {
    if (props.dayLabels !== undefined) {
      return props.dayLabels;
    }
    if (firstDayOfWeek === 1) {
      return defaultScheduleDays;
    }
    const rotated: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const label = SUNDAY_FIRST_DAYS[(firstDayOfWeek + i) % 7];
      if (label !== undefined) {
        rotated.push(label);
      }
    }
    return rotated;
  }, [props.dayLabels, firstDayOfWeek]);

  const hours = useMemo(() => {
    const list: number[] = [];
    for (let h = startHour; h < endHour; h += 1) {
      list.push(h);
    }
    return list;
  }, [startHour, endHour]);

  const totalMinutesSpan = (endHour - startHour) * 60;
  const gridHeight = hours.length * slotHeight;

  const eventsById = useMemo(() => {
    const map = new Map<string, ScheduleEvent>();
    for (const event of props.events) {
      map.set(event.id, event);
    }
    return map;
  }, [props.events]);

  const dayColumns = useMemo(() => {
    const columns: Array<{
      readonly dayIndex: number;
      readonly label: string;
      readonly key: string;
    }> = [];
    if (activeView === "week") {
      for (let d = 0; d < dayLabels.length; d += 1) {
        const label = dayLabels[d] ?? `Day ${String(d + 1)}`;
        columns.push({ dayIndex: d, label, key: `day-col-${String(d)}` });
      }
      return columns;
    }
    const clampedDay = Math.max(0, Math.min(Math.max(0, dayLabels.length - 1), activeDayIndex));
    const label = dayLabels[clampedDay] ?? `Day ${String(clampedDay + 1)}`;
    columns.push({ dayIndex: clampedDay, label, key: `day-col-${String(clampedDay)}` });
    return columns;
  }, [activeDayIndex, activeView, dayLabels]);

  const layoutByDay = useMemo(() => {
    const map = new Map<number, ReturnType<typeof partitionScheduleOverlaps>>();
    for (const col of dayColumns) {
      const dayEvents = props.events.filter((event) => {
        const eventDay = event.dayIndex ?? 0;
        return eventDay === col.dayIndex;
      });
      map.set(
        col.dayIndex,
        partitionScheduleOverlaps(dayEvents, { snapIntervalMinutes: snapInterval }),
      );
    }
    return map;
  }, [dayColumns, props.events, snapInterval]);

  const sortedAgendaEvents = useMemo(
    () =>
      props.events.toSorted((a, b) => {
        const dayA = a.dayIndex ?? 0;
        const dayB = b.dayIndex ?? 0;
        if (dayA !== dayB) {
          return dayA - dayB;
        }
        return a.startMinutes - b.startMinutes;
      }),
    [props.events],
  );

  const { onViewChange, onSelectEvent, onCreateSlot, onMoveEvent, onResizeEvent } = props;

  const handleViewSwitch = useCallback(
    (nextView: ScheduleViewMode): void => {
      tactile.trigger("selection");
      if (!isViewControlled) {
        setInternalView(nextView);
      }
      if (onViewChange !== undefined) {
        onViewChange(nextView);
      }
    },
    [tactile, isViewControlled, onViewChange],
  );

  const handleSelectEvent = useCallback(
    (event: ScheduleEvent): void => {
      tactile.trigger("selection");
      if (onSelectEvent !== undefined) {
        onSelectEvent(event);
      }
    },
    [tactile, onSelectEvent],
  );

  const handleCreateSlot = useCallback(
    (dayIndex: number, hour: number): void => {
      if (suppressSlotClickRef.current) {
        suppressSlotClickRef.current = false;
        return;
      }
      tactile.trigger("impactLight");
      if (onCreateSlot !== undefined) {
        onCreateSlot({ dayIndex, startMinutes: hour * 60, endMinutes: (hour + 1) * 60 });
      }
    },
    [tactile, onCreateSlot],
  );

  const gridSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: activeView !== "agenda" && createDrag === null,
    onSwipeCommit: (dir) => {
      const delta = dir === -1 ? 1 : -1;
      if (activeView === "day" && dayLabels.length > 1) {
        setActiveDayIndex((prev) => (prev + delta + dayLabels.length) % dayLabels.length);
      } else if (activeView === "week") {
        handleViewSwitch(delta === 1 ? "agenda" : "day");
      }
    },
  });

  const handleTabKeyDown = useCallback(
    (
      currentIdx: number,
      event: { readonly key: string; readonly preventDefault: () => void },
    ): void => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
        return;
      }
      event.preventDefault();
      const rightDelta = isRtl ? -1 : 1;
      const delta = event.key === "ArrowRight" ? rightDelta : -rightDelta;
      const nextIdx = (currentIdx + delta + VIEW_MODES.length) % VIEW_MODES.length;
      const nextMode = VIEW_MODES[nextIdx];
      if (nextMode !== undefined) {
        handleViewSwitch(nextMode.id);
        focusDomElement(tabRefs.current[nextIdx]);
      }
    },
    [isRtl, handleViewSwitch],
  );

  const startMinutes = startHour * 60;
  const endMinutes = endHour * 60;

  const handleColumnPointerDown = useCallback(
    (dayIndex: number, event: SchedulePointerEvent): void => {
      suppressSlotClickRef.current = false;
      if (onCreateSlot === undefined || !config.interaction.gestures.enabled) {
        return;
      }
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect === undefined || rect.height <= 0) {
        return;
      }
      const relY = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
      const rawMin = startMinutes + (relY / rect.height) * totalMinutesSpan;
      const snapped = Math.max(
        startMinutes,
        Math.min(endMinutes - snapInterval, snapMinutes(rawMin, snapInterval)),
      );
      const next: CreateDragState = {
        pointerId: event.pointerId ?? 0,
        dayIndex,
        anchorMinutes: snapped,
        currentMinutes: snapped,
        gridTop: rect.top,
        gridHeight: rect.height,
        dragged: false,
      };
      createDragRef.current = next;
    },
    [
      config.interaction.gestures.enabled,
      endMinutes,
      onCreateSlot,
      snapInterval,
      startMinutes,
      totalMinutesSpan,
    ],
  );

  const handleColumnPointerMove = useCallback(
    (event: SchedulePointerEvent): void => {
      const state = createDragRef.current;
      if (state === null || state.pointerId !== (event.pointerId ?? 0)) {
        return;
      }
      const relY = Math.max(0, Math.min(state.gridHeight, event.clientY - state.gridTop));
      const rawMin = startMinutes + (relY / Math.max(1, state.gridHeight)) * totalMinutesSpan;
      const snapped = Math.max(
        startMinutes,
        Math.min(endMinutes - snapInterval, snapMinutes(rawMin, snapInterval)),
      );
      if (snapped !== state.currentMinutes) {
        const updated: CreateDragState = { ...state, currentMinutes: snapped, dragged: true };
        createDragRef.current = updated;
        setCreateDrag(updated);
        tactile.trigger("selection");
      }
    },
    [endMinutes, snapInterval, startMinutes, tactile, totalMinutesSpan],
  );

  const handleColumnPointerEnd = useCallback(
    (event: SchedulePointerEvent): void => {
      const state = createDragRef.current;
      if (state === null || state.pointerId !== (event.pointerId ?? 0)) {
        return;
      }
      createDragRef.current = null;
      setCreateDrag(null);
      if (state.dragged && onCreateSlot !== undefined) {
        suppressSlotClickRef.current = true;
        const rangeStart = Math.min(state.anchorMinutes, state.currentMinutes);
        const rangeEnd = Math.min(
          endMinutes,
          Math.max(state.anchorMinutes, state.currentMinutes) + snapInterval,
        );
        tactile.trigger("snap");
        onCreateSlot({ dayIndex: state.dayIndex, startMinutes: rangeStart, endMinutes: rangeEnd });
      }
    },
    [endMinutes, onCreateSlot, snapInterval, tactile],
  );
  const showCurrentNeedle =
    props.currentTimeMinutes !== undefined &&
    props.currentTimeMinutes >= startMinutes &&
    props.currentTimeMinutes <= endMinutes;
  const todayColumnIndex =
    activeView === "day" || dayLabels.length !== 7
      ? 0
      : (currentDayOfWeek - firstDayOfWeek + 7) % 7;
  const needleTopPx =
    props.currentTimeMinutes !== undefined
      ? ((props.currentTimeMinutes - startMinutes) / totalMinutesSpan) * gridHeight
      : 0;

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      width: "100%",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      color: schemeTokens.foreground,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    tokens.spacing,
    config.typography.fontFamily,
    config.typography.roles.ui,
    schemeTokens.foreground,
    props.style,
  ]);

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const mediumWeight = resolveFontWeight(config.typography.weights.medium);
  const semiboldWeight = resolveFontWeight(config.typography.weights.semibold);
  const eventHoverShadow = useMemo(
    () =>
      resolveSurfaceRecipe(tokens, {
        scheme,
        tier: "raised",
        emphasis: "soft",
        tone,
        state: "hover",
      }).boxShadow,
    [tokens, scheme, tone],
  );

  return (
    <SurfaceFrame
      ariaLabel="Schedule"
      emphasis="outline"
      id={props.id}
      padding={tokens.spacing["3"] ?? 12}
      radius={tokens.radii.lg}
      role="region"
      style={rootStyle}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing["2"] ?? 8,
        }}
      >
        <TextPrimitive
          as="span"
          style={{ fontSize: tokens.typography.sm.fontSize, fontWeight: semiboldWeight }}
        >
          Schedule
        </TextPrimitive>

        <Box
          ariaLabel="Schedule view mode"
          role="tablist"
          style={{
            display: "inline-flex",
            flexDirection: "row",
            gap: tokens.spacing["1"] ?? 4,
            padding: 2,
            borderRadius: tokens.radii.md,
            backgroundColor: schemeTokens.ramps.neutral.step3,
          }}
        >
          {VIEW_MODES.map((mode, modeIdx) => {
            const isSelected = activeView === mode.id;
            const isTabFocused = focusedTabIdx === modeIdx;
            return (
              <PressablePrimitive
                ariaSelected={isSelected}
                key={mode.id}
                onBlur={() => {
                  setFocusedTabIdx((prev) => (prev === modeIdx ? null : prev));
                }}
                onFocus={() => {
                  setFocusedTabIdx(shouldShowFocusRing() ? modeIdx : null);
                }}
                onKeyDown={(event) => {
                  handleTabKeyDown(modeIdx, event);
                }}
                onPress={() => {
                  handleViewSwitch(mode.id);
                }}
                ref={(node) => {
                  tabRefs.current[modeIdx] = node;
                }}
                role="tab"
                style={{
                  paddingInline: tokens.spacing["2.5"] ?? 10,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: isSelected ? schemeTokens.ramps[tone].step9 : "transparent",
                  color: isSelected ? schemeTokens.ramps[tone].onSolid : schemeTokens.foreground,
                  boxShadow: isTabFocused
                    ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                    : undefined,
                  outline: "none",
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: isSelected ? semiboldWeight : mediumWeight,
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                tabIndex={isSelected ? 0 : -1}
                testId={prefix !== undefined ? `${prefix}view-${mode.id}` : undefined}
                type="button"
              >
                <TextPrimitive as="span">{mode.label}</TextPrimitive>
              </PressablePrimitive>
            );
          })}
        </Box>
      </Box>

      {activeView === "agenda" ? (
        <Box
          key="agenda-view"
          role="list"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["1.5"] ?? 6,
            animation: reducedMotion
              ? undefined
              : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
          }}
          testId={prefix !== undefined ? `${prefix}agenda` : undefined}
        >
          {sortedAgendaEvents.length === 0 ? (
            <TextPrimitive
              as="span"
              style={{
                fontSize: tokens.typography.sm.fontSize,
                color: schemeTokens.foregroundMuted,
              }}
            >
              No scheduled events
            </TextPrimitive>
          ) : (
            sortedAgendaEvents.map((event) => {
              const eventTone = event.tone ?? tone;
              const dayName = dayLabels[event.dayIndex ?? 0] ?? "";
              const isEventHovered = hoveredEventId === event.id;
              return (
                <Box key={event.id} role="listitem">
                  <PressablePrimitive
                    onHoverIn={() => {
                      setHoveredEventId(event.id);
                    }}
                    onHoverOut={() => {
                      setHoveredEventId((prev) => (prev === event.id ? null : prev));
                    }}
                    onPress={() => {
                      handleSelectEvent(event);
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingInline: tokens.spacing["3"] ?? 12,
                      paddingBlock: tokens.spacing["2"] ?? 8,
                      borderRadius: tokens.radii.md,
                      borderWidth: 1,
                      borderStyle: "solid",
                      borderColor: schemeTokens.ramps[eventTone].step6,
                      backgroundColor: schemeTokens.ramps[eventTone].step3,
                      color: schemeTokens.ramps[eventTone].step11,
                      textAlign: "start",
                      width: "100%",
                      cursor: "pointer",
                      transform:
                        isEventHovered && !reducedMotion ? "translateY(-1px)" : "translateY(0)",
                      boxShadow: isEventHovered ? eventHoverShadow : undefined,
                      transition: reducedMotion
                        ? undefined
                        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    }}
                    testId={prefix !== undefined ? `${prefix}event-${event.id}` : undefined}
                    type="button"
                  >
                    <Box as="span" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <TextPrimitive
                        as="span"
                        style={{
                          fontSize: tokens.typography.sm.fontSize,
                          fontWeight: semiboldWeight,
                        }}
                      >
                        {event.title}
                      </TextPrimitive>
                      {event.subtitle !== undefined ? (
                        <TextPrimitive
                          as="span"
                          style={{
                            fontSize: tokens.typography.xs.fontSize,
                            color: schemeTokens.foregroundMuted,
                          }}
                        >
                          {event.subtitle}
                        </TextPrimitive>
                      ) : null}
                    </Box>
                    <TextPrimitive
                      as="span"
                      style={{
                        fontSize: tokens.typography.xs.fontSize,
                        fontFamily: config.typography.fontFamily.mono.join(", "),
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {`${dayName} ${formatScheduleTime(event.startMinutes)}–${formatScheduleTime(event.endMinutes)}`}
                    </TextPrimitive>
                  </PressablePrimitive>
                </Box>
              );
            })
          )}
        </Box>
      ) : (
        <Box
          key={activeView}
          onLostPointerCapture={gridSwipe.handlers.onLostPointerCapture}
          onPointerCancel={gridSwipe.handlers.onPointerCancel}
          onPointerDown={gridSwipe.handlers.onPointerDown}
          onPointerMove={gridSwipe.handlers.onPointerMove}
          onPointerUp={gridSwipe.handlers.onPointerUp}
          style={{
            display: "flex",
            flexDirection: "row",
            width: "100%",
            position: "relative",
            touchAction: "pan-y",
            transform:
              gridSwipe.offsetPx !== 0
                ? `translate3d(${String(Math.round(gridSwipe.offsetPx * 0.25))}px, 0, 0)`
                : undefined,
            animation: reducedMotion
              ? undefined
              : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
          }}
          testId={prefix !== undefined ? `${prefix}grid` : undefined}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "column",
              width: 56,
              paddingTop: activeView === "week" ? 28 : 0,
              flexShrink: 0,
            }}
          >
            {hours.map((hour) => (
              <Box
                key={`hour-label-${String(hour)}`}
                style={{
                  height: slotHeight,
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "flex-end",
                  paddingInlineEnd: tokens.spacing["2"] ?? 8,
                  boxSizing: "border-box",
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foregroundMuted,
                    fontFamily: config.typography.fontFamily.mono.join(", "),
                    fontVariantNumeric: "tabular-nums",
                    transform: "translateY(-50%)",
                  }}
                >
                  {formatScheduleTime(hour * 60)}
                </TextPrimitive>
              </Box>
            ))}
          </Box>

          <Box
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${String(dayColumns.length)}, 1fr)`,
              flex: 1,
              gap: tokens.spacing["1"] ?? 4,
            }}
          >
            {dayColumns.map((col) => {
              const items = layoutByDay.get(col.dayIndex) ?? [];
              return (
                <Box key={col.key} style={{ display: "flex", flexDirection: "column" }}>
                  {activeView === "week" ? (
                    <Box
                      style={{
                        height: 28,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: 0,
                        borderBottomWidth: 1,
                        borderStyle: "solid",
                        borderBottomColor: schemeTokens.borderSubtle,
                      }}
                    >
                      <TextPrimitive
                        as="span"
                        style={{
                          fontSize: tokens.typography.xs.fontSize,
                          fontWeight: semiboldWeight,
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {col.label}
                      </TextPrimitive>
                    </Box>
                  ) : null}

                  <Box
                    onPointerCancel={handleColumnPointerEnd}
                    onPointerDown={(event) => {
                      handleColumnPointerDown(col.dayIndex, event);
                    }}
                    onPointerMove={handleColumnPointerMove}
                    onPointerUp={handleColumnPointerEnd}
                    style={{
                      position: "relative",
                      height: gridHeight,
                      borderWidth: 0,
                      borderInlineStartWidth: 1,
                      borderStyle: "solid",
                      borderInlineStartColor: schemeTokens.borderSubtle,
                    }}
                  >
                    {hours.map((hour) => (
                      <PressablePrimitive
                        ariaLabel={`Create event on ${col.label} at ${formatScheduleTime(hour * 60)}`}
                        key={`${col.key}-slot-${String(hour)}`}
                        onPress={() => {
                          handleCreateSlot(col.dayIndex, hour);
                        }}
                        style={{
                          display: "block",
                          width: "100%",
                          height: slotHeight,
                          borderWidth: 0,
                          borderBottomWidth: 1,
                          borderStyle: "solid",
                          borderBottomColor: schemeTokens.borderSubtle,
                          backgroundColor: "transparent",
                          padding: 0,
                          boxSizing: "border-box",
                        }}
                        testId={
                          prefix !== undefined
                            ? `${prefix}slot-${String(col.dayIndex)}-${String(hour)}`
                            : undefined
                        }
                        type="button"
                      />
                    ))}

                    {createDrag !== null && createDrag.dayIndex === col.dayIndex ? (
                      <Box
                        ariaHidden
                        style={{
                          position: "absolute",
                          left: 2,
                          right: 2,
                          top:
                            ((Math.min(createDrag.anchorMinutes, createDrag.currentMinutes) -
                              startMinutes) /
                              totalMinutesSpan) *
                            gridHeight,
                          height: Math.max(
                            16,
                            ((Math.abs(createDrag.currentMinutes - createDrag.anchorMinutes) +
                              snapInterval) /
                              totalMinutesSpan) *
                              gridHeight,
                          ),
                          borderRadius: tokens.radii.sm,
                          borderWidth: 1,
                          borderStyle: "dashed",
                          borderColor: schemeTokens.ramps[tone].step9,
                          backgroundColor: schemeTokens.ramps[tone].step3,
                          opacity: 0.75,
                          pointerEvents: "none",
                          zIndex: 3,
                        }}
                        testId={prefix !== undefined ? `${prefix}create-preview` : undefined}
                      />
                    ) : null}

                    {showCurrentNeedle && col.dayIndex === todayColumnIndex ? (
                      <Box
                        ariaHidden
                        style={{
                          position: "absolute",
                          left: 0,
                          right: 0,
                          top: needleTopPx,
                          height: 2,
                          backgroundColor: schemeTokens.ramps.danger.step9,
                          pointerEvents: "none",
                          zIndex: 2,
                        }}
                        testId={prefix !== undefined ? `${prefix}needle` : undefined}
                      >
                        <Box
                          style={{
                            position: "absolute",
                            insetInlineStart: -4,
                            top: -3,
                            width: 8,
                            height: 8,
                            borderRadius: tokens.radii.full,
                            backgroundColor: schemeTokens.ramps.danger.step9,
                          }}
                        />
                      </Box>
                    ) : null}

                    {items.map((layoutItem) => {
                      const original = eventsById.get(layoutItem.id);
                      if (original === undefined) {
                        return null;
                      }
                      const widthPct = 100 / layoutItem.totalColumns;
                      const leftPct = layoutItem.column * widthPct;
                      const eventTone = original.tone ?? tone;

                      return (
                        <ScheduleEventBlock
                          dayCount={dayLabels.length}
                          endMinutes={endMinutes}
                          event={original}
                          eventHoverShadow={eventHoverShadow}
                          eventTone={eventTone}
                          gridHeight={gridHeight}
                          isHovered={hoveredEventId === original.id}
                          isRtl={isRtl}
                          isWeekView={activeView === "week"}
                          key={original.id}
                          leftPct={leftPct}
                          onHoverIn={() => {
                            setHoveredEventId(original.id);
                          }}
                          onHoverOut={() => {
                            setHoveredEventId((prev) => (prev === original.id ? null : prev));
                          }}
                          onMoveEvent={onMoveEvent}
                          onResizeEvent={onResizeEvent}
                          onSelect={handleSelectEvent}
                          prefix={prefix}
                          reducedMotion={reducedMotion}
                          snapInterval={snapInterval}
                          startMinutes={startMinutes}
                          totalMinutesSpan={totalMinutesSpan}
                          widthPct={widthPct}
                        />
                      );
                    })}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
    </SurfaceFrame>
  );
}
