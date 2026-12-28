import { useEffect, useLayoutEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PressablePrimitive,
  ScrollViewPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  SurfaceRecipeController,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  SegmentedStyleResolver,
} from "../../../shared/index.js";
import { scheduleViewModes } from "../constants/schedule_view_modes.js";
import { ScheduleViewController } from "../controllers/schedule_view_controller.js";
import { ScheduleViewStyleResolver } from "../styles/schedule_view_style_resolver.js";
import { formatScheduleTime } from "../utils/format_schedule_time.js";
import { ScheduleEventBlock } from "./ScheduleEventBlock.js";

import type { ReactElement } from "react";

import type { TemporalState } from "@voloux/ui/core";

import type { ScheduleViewProps } from "../types/schedule_view_props.js";

export function ScheduleView(props: ScheduleViewProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const isRtl = useVolouxContext().direction === "rtl";

  const tabRefs = useRef<unknown[]>([]);
  const daysRef = useRef<unknown>(null);
  const eventRefs = useRef<Map<string, unknown>>(new Map());

  const dayHeaderHeight = TextScaleResolver.resolveRoom(tokens, 28);
  const slotHeight = Math.max(24, props.slotHeight ?? TextScaleResolver.resolveRoom(tokens, 48));
  const tone = props.tone ?? "brand";
  const firstDayOfWeek = config.defaults.date.firstDayOfWeek;

  const modelOptions = {
    events: props.events,
    view: props.view,
    defaultView: props.defaultView,
    startHour: props.startHour,
    endHour: props.endHour,
    snapIntervalMinutes: props.snapIntervalMinutes,
    dayLabels: props.dayLabels,
    firstDayOfWeek,
    timeZone: config.defaults.date.timeZone,
  };

  const [_temporalSnapshot, controller] = useMvcController<TemporalState, ScheduleViewController>(
    () => new ScheduleViewController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );
  const state = controller.getState();

  const { onViewChange, onSelectEvent, onCreateSlot, onMoveEvent, onResizeEvent } = props;

  const gridSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: state.activeView !== "agenda" && state.createDrag === null,
    onSwipeCommit: (dir) => {
      controller.handleGridSwipe(dir, { onViewChange, onHaptic: tactile.trigger });
    },
  });

  const startMinutes = state.startHour * 60;
  const endMinutes = state.endHour * 60;
  const totalMinutesSpan = (state.endHour - state.startHour) * 60;
  const gridHeight = state.hours.length * slotHeight;

  const showCurrentNeedle =
    props.currentTimeMinutes !== undefined &&
    props.currentTimeMinutes >= startMinutes &&
    props.currentTimeMinutes <= endMinutes;
  const todayColumnIndex =
    state.activeView === "day" || state.dayLabels.length !== 7
      ? 0
      : (state.currentDayOfWeek - firstDayOfWeek + 7) % 7;
  const needleTopPx =
    props.currentTimeMinutes !== undefined
      ? ((props.currentTimeMinutes - startMinutes) / totalMinutesSpan) * gridHeight
      : 0;

  const rootStyle = useMemo(
    () =>
      ScheduleViewStyleResolver.resolveRootStyle({
        config,
        tokens,
        schemeTokens,
        style: props.style,
      }),
    [config, tokens, schemeTokens, props.style],
  );

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const weights = ScheduleViewStyleResolver.resolveFontWeights(config);
  const segmented = SegmentedStyleResolver.resolve({ tokens, schemeTokens, reducedMotion });
  const focusRingShadow = ScheduleViewStyleResolver.resolveFocusRingShadow(config, schemeTokens);
  const dayGap = tokens.spacing["1"] ?? 4;
  const dayCount = state.dayColumns.length;
  // A week shows all of its days as long as these are wide enough for short words. On less room
  // they get wide enough for titles, also of events at the same time, and the week scrolls.
  const leastDayStep = TextScaleResolver.resolveRoom(tokens, 72) + dayGap;
  const leastWeekWidth = dayCount * leastDayStep - dayGap;
  const dayStep = state.hasRoomForWeek
    ? leastDayStep
    : TextScaleResolver.resolveRoom(tokens, 44 + 44 * Math.min(3, controller.countLanes())) +
      dayGap;
  // Keeps the dot of the current time and focus rings, which stand out of a day, in sight.
  const scrollInset = 4;
  const isScrolling = state.activeView === "week" && !state.hasRoomForWeek;
  const firstDayIndex = showCurrentNeedle ? todayColumnIndex : 0;
  useLayoutEffect(() => {
    controller.alignWeek(daysRef.current, { isScrolling, dayStep, firstDayIndex, isRtl });
  }, [controller, isScrolling, dayStep, firstDayIndex, isRtl]);
  useEffect(() => {
    controller.consumePendingFocus(props.events, eventRefs.current);
  }, [controller, props.events]);
  const eventHoverShadow = useMemo(
    () =>
      SurfaceRecipeController.resolve(tokens, {
        scheme,
        tier: "raised",
        emphasis: "soft",
        tone,
        state: "hover",
      }).boxShadow,
    [tokens, scheme, tone],
  );

  const dayGrid = (
    <Box
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${String(dayCount)}, minmax(0, 1fr))`,
        flex: 1,
        gap: dayGap,
      }}
    >
      {state.dayColumns.map((col) => {
        const items = state.layoutByDay.get(col.dayIndex) ?? [];
        return (
          <Box
            key={col.key}
            style={{
              display: "flex",
              flexDirection: "column",
              // An event that is dragged to another day stands above the events there.
              zIndex: items.some((item) => item.id === state.movingEventId) ? 5 : undefined,
            }}
          >
            {state.activeView === "week" ? (
              <Box
                style={{
                  height: dayHeaderHeight,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 0,
                  borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
                  borderStyle: "solid",
                  borderBottomColor: schemeTokens.borderSubtle,
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: weights.semibold,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {col.label}
                </TextPrimitive>
              </Box>
            ) : null}

            <Box
              onLostPointerCapture={(event) => {
                controller.handleColumnPointerCancel(event, {
                  onCreateSlot,
                  onHaptic: tactile.trigger,
                });
              }}
              onPointerCancel={(event) => {
                controller.handleColumnPointerCancel(event, {
                  onCreateSlot,
                  onHaptic: tactile.trigger,
                });
              }}
              onPointerDown={(event) => {
                controller.handleColumnPointerDown(col.dayIndex, event, {
                  hasOnCreateSlot: onCreateSlot !== undefined,
                  gesturesEnabled: config.interaction.gestures.enabled,
                });
              }}
              onPointerMove={(event) => {
                controller.handleColumnPointerMove(event, tactile.trigger);
              }}
              onPointerUp={(event) => {
                controller.handleColumnPointerEnd(event, {
                  onCreateSlot,
                  onHaptic: tactile.trigger,
                });
              }}
              style={{
                position: "relative",
                height: gridHeight,
                borderWidth: 0,
                borderInlineStartWidth: 1,
                borderStyle: "solid",
                borderInlineStartColor: schemeTokens.borderSubtle,
              }}
            >
              {state.hours.map((hour) => (
                <PressablePrimitive
                  ariaLabel={`Create event on ${col.label} at ${formatScheduleTime(hour * 60)}`}
                  key={`${col.key}-slot-${String(hour)}`}
                  onPress={() => {
                    controller.createSlot(col.dayIndex, hour, {
                      onCreateSlot,
                      onHaptic: tactile.trigger,
                    });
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

              {state.createDrag !== null && state.createDrag.dayIndex === col.dayIndex ? (
                <Box
                  ariaHidden
                  style={{
                    position: "absolute",
                    left: 2,
                    right: 2,
                    top:
                      ((Math.min(state.createDrag.anchorMinutes, state.createDrag.currentMinutes) -
                        startMinutes) /
                        totalMinutesSpan) *
                      gridHeight,
                    height: Math.max(
                      16,
                      ((Math.abs(state.createDrag.currentMinutes - state.createDrag.anchorMinutes) +
                        state.snapInterval) /
                        totalMinutesSpan) *
                        gridHeight,
                    ),
                    borderRadius: tokens.radii.sm,
                    borderWidth: 1,
                    borderStyle: "dashed",
                    borderColor: schemeTokens.ramps[tone].step9,
                    backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", tone),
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
                const original = state.eventsById.get(layoutItem.id);
                if (original === undefined) {
                  return null;
                }
                const widthPct = 100 / layoutItem.totalColumns;
                const leftPct = layoutItem.column * widthPct;
                const eventTone = original.tone ?? tone;

                return (
                  <ScheduleEventBlock
                    blockRef={(node) => {
                      if (node === null) {
                        eventRefs.current.delete(original.id);
                      } else {
                        eventRefs.current.set(original.id, node);
                      }
                    }}
                    dayCount={state.dayLabels.length}
                    daySpacing={dayGap + 1}
                    daysRef={daysRef}
                    endMinutes={endMinutes}
                    event={original}
                    eventHoverShadow={eventHoverShadow}
                    eventTone={eventTone}
                    gridHeight={gridHeight}
                    isHovered={state.hoveredEventId === original.id}
                    isRtl={isRtl}
                    isWeekView={state.activeView === "week"}
                    key={original.id}
                    leftPct={leftPct}
                    onHoverIn={() => {
                      controller.setHoveredEventId(original.id);
                    }}
                    onHoverOut={() => {
                      controller.clearHoveredEventId(original.id);
                    }}
                    onLeaveDay={() => {
                      controller.requestEventFocus(original.id, props.events);
                    }}
                    onMoveEvent={onMoveEvent}
                    onMovingChange={(isMoving) => {
                      controller.setMovingEventId(isMoving ? original.id : null);
                    }}
                    onResizeEvent={onResizeEvent}
                    onSelect={(ev) => {
                      controller.selectEvent(ev, { onSelectEvent, onHaptic: tactile.trigger });
                    }}
                    prefix={prefix}
                    reducedMotion={reducedMotion}
                    snapInterval={state.snapInterval}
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
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing["2"] ?? 8,
        }}
      >
        <TextPrimitive
          as="span"
          style={{ fontSize: tokens.typography.sm.fontSize, fontWeight: weights.semibold }}
        >
          Schedule
        </TextPrimitive>

        <Box ariaLabel="Schedule view mode" role="tablist" style={segmented.trackStyle}>
          {scheduleViewModes.map((mode, modeIdx) => {
            const isSelected = state.activeView === mode.id;
            const isTabFocused = state.focusedTabIdx === modeIdx;
            return (
              <PressablePrimitive
                ariaSelected={isSelected}
                key={mode.id}
                onBlur={() => {
                  controller.clearFocusedTabIdx(modeIdx);
                }}
                onFocus={() => {
                  controller.setFocusedTabIdx(shouldShowFocusRing() ? modeIdx : null);
                }}
                onKeyDown={(event) => {
                  controller.handleTabKeyDown(modeIdx, event, {
                    isRtl,
                    tabNodes: tabRefs.current,
                    onViewChange,
                    onHaptic: tactile.trigger,
                  });
                }}
                onPress={() => {
                  controller.switchView(mode.id, { onViewChange, onHaptic: tactile.trigger });
                }}
                ref={(node) => {
                  tabRefs.current[modeIdx] = node;
                }}
                role="tab"
                style={{
                  ...segmented.resolveSegmentStyle({
                    selected: isSelected,
                    focusRingShadow: isTabFocused ? focusRingShadow : undefined,
                  }),
                  outline: "none",
                }}
                tabIndex={isSelected ? 0 : -1}
                testId={prefix !== undefined ? `${prefix}view-${mode.id}` : undefined}
                type="button"
              >
                <TextPrimitive as="span" style={segmented.resolveSegmentTextStyle(isSelected)}>
                  {mode.label}
                </TextPrimitive>
              </PressablePrimitive>
            );
          })}
        </Box>
      </Box>

      {state.activeView === "agenda" ? (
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
          {state.sortedAgendaEvents.length === 0 ? (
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
            state.sortedAgendaEvents.map((event) => {
              const eventTone = event.tone ?? tone;
              const dayName = state.dayLabels[event.dayIndex ?? 0] ?? "";
              const isEventHovered = state.hoveredEventId === event.id;
              return (
                <Box key={event.id} role="listitem">
                  <PressablePrimitive
                    onHoverIn={() => {
                      controller.setHoveredEventId(event.id);
                    }}
                    onHoverOut={() => {
                      controller.clearHoveredEventId(event.id);
                    }}
                    onPress={() => {
                      controller.selectEvent(event, { onSelectEvent, onHaptic: tactile.trigger });
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      // Without room beside the title, the time moves below it.
                      flexWrap: "wrap",
                      alignItems: "center",
                      columnGap: tokens.spacing["3"] ?? 12,
                      rowGap: tokens.spacing["0.5"] ?? 2,
                      paddingInline: tokens.spacing["3"] ?? 12,
                      paddingBlock: tokens.spacing["2"] ?? 8,
                      borderRadius: ButtonRadiusResolver.resolve(tokens),
                      ...BorderStyleResolver.resolve(
                        tokens,
                        schemeTokens,
                        schemeTokens.ramps[eventTone].step6,
                      ),
                      backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", eventTone),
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
                    <Box
                      as="span"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: tokens.spacing["0.5"] ?? 2,
                        flexGrow: 1,
                        flexShrink: 1,
                        flexBasis: TextScaleResolver.resolveRoom(tokens, 120),
                        minWidth: 0,
                      }}
                    >
                      <TextPrimitive
                        as="span"
                        style={{
                          fontSize: tokens.typography.sm.fontSize,
                          fontWeight: weights.semibold,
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
                        whiteSpace: "nowrap",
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
          key={state.activeView}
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
            touchAction: gridSwipe.touchAction,
            transform:
              gridSwipe.offsetPx !== 0
                ? `translate3d(${String(Math.round(gridSwipe.offsetPx * 0.25))}px, 0, 0)`
                : undefined,
            animation: reducedMotion
              ? undefined
              : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
          }}
          swipeDirections={gridSwipe.swipeDirections}
          testId={prefix !== undefined ? `${prefix}grid` : undefined}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "column",
              width: TextScaleResolver.resolveRoom(tokens, 56),
              paddingTop: state.activeView === "week" ? dayHeaderHeight : 0,
              flexShrink: 0,
            }}
          >
            {state.hours.map((hour) => (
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

          {state.activeView === "week" ? (
            <MeasuredView
              measureKey={leastWeekWidth}
              onMeasure={(rect) => {
                controller.measureWeek(rect.width, leastWeekWidth);
              }}
              style={{ flex: 1, minWidth: 0 }}
            >
              <ScrollViewPrimitive
                contentStyle={{
                  boxSizing: "border-box",
                  paddingInline: scrollInset,
                  paddingBottom: scrollInset,
                }}
                horizontal
                minContentWidth={dayCount * dayStep - dayGap + 2 * scrollInset}
                ref={daysRef}
                style={{
                  marginInline: -scrollInset,
                  marginBottom: -scrollInset,
                  scrollPaddingInlineStart: scrollInset,
                  scrollPaddingInlineEnd: scrollInset,
                }}
                tabIndex={-1}
                testId={prefix !== undefined ? `${prefix}days` : undefined}
              >
                {dayGrid}
              </ScrollViewPrimitive>
            </MeasuredView>
          ) : (
            dayGrid
          )}
        </Box>
      )}
    </SurfaceFrame>
  );
}
