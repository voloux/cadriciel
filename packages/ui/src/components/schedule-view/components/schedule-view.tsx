import { useCallback, useMemo, useRef, useState } from "react";

import { partitionScheduleOverlaps } from "@voloux/core";
import { useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { defaultScheduleDays } from "../constants/default-schedule-days.js";
import { formatScheduleTime } from "../utils/format-schedule-time.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { ScheduleEvent } from "../types/schedule-event.js";
import type { ScheduleViewMode } from "../types/schedule-view-mode.js";
import type { ScheduleViewProps } from "../types/schedule-view-props.js";

const VIEW_MODES: ReadonlyArray<{ readonly id: ScheduleViewMode; readonly label: string }> = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "agenda", label: "Agenda" },
];

const SUNDAY_FIRST_DAYS: readonly string[] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CURRENT_DAY_OF_WEEK = new Date().getDay();

function focusTabNode(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

export function ScheduleView(props: ScheduleViewProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const isViewControlled = props.view !== undefined;
  const [internalView, setInternalView] = useState<ScheduleViewMode>(props.defaultView ?? "day");
  const activeView = isViewControlled ? (props.view ?? "day") : internalView;
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);

  const tabRefs = useRef<unknown[]>([]);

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
    const count = activeView === "week" ? dayLabels.length : 1;
    for (let d = 0; d < count; d += 1) {
      const label = dayLabels[d] ?? `Day ${String(d + 1)}`;
      columns.push({ dayIndex: d, label, key: `day-col-${String(d)}` });
    }
    return columns;
  }, [activeView, dayLabels]);

  const layoutByDay = useMemo(() => {
    const map = new Map<number, ReturnType<typeof partitionScheduleOverlaps>>();
    for (const col of dayColumns) {
      const dayEvents = props.events.filter((event) => {
        const eventDay = event.dayIndex ?? 0;
        return activeView === "day" ? eventDay === 0 : eventDay === col.dayIndex;
      });
      map.set(
        col.dayIndex,
        partitionScheduleOverlaps(dayEvents, { snapIntervalMinutes: snapInterval }),
      );
    }
    return map;
  }, [dayColumns, props.events, activeView, snapInterval]);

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

  const { onViewChange, onSelectEvent, onCreateSlot } = props;

  const handleViewSwitch = useCallback(
    (nextView: ScheduleViewMode): void => {
      haptics.trigger("selection");
      if (!isViewControlled) {
        setInternalView(nextView);
      }
      if (onViewChange !== undefined) {
        onViewChange(nextView);
      }
    },
    [haptics, isViewControlled, onViewChange],
  );

  const handleSelectEvent = useCallback(
    (event: ScheduleEvent): void => {
      haptics.trigger("selection");
      if (onSelectEvent !== undefined) {
        onSelectEvent(event);
      }
    },
    [haptics, onSelectEvent],
  );

  const handleCreateSlot = useCallback(
    (dayIndex: number, hour: number): void => {
      haptics.trigger("impactLight");
      if (onCreateSlot !== undefined) {
        onCreateSlot({ dayIndex, startMinutes: hour * 60, endMinutes: (hour + 1) * 60 });
      }
    },
    [haptics, onCreateSlot],
  );

  const handleTabKeyDown = useCallback(
    (
      currentIdx: number,
      event: { readonly key: string; readonly preventDefault: () => void },
    ): void => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
        return;
      }
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const nextIdx = (currentIdx + delta + VIEW_MODES.length) % VIEW_MODES.length;
      const nextMode = VIEW_MODES[nextIdx];
      if (nextMode !== undefined) {
        handleViewSwitch(nextMode.id);
        focusTabNode(tabRefs.current[nextIdx]);
      }
    },
    [handleViewSwitch],
  );

  const startMinutes = startHour * 60;
  const endMinutes = endHour * 60;
  const showCurrentNeedle =
    props.currentTimeMinutes !== undefined &&
    props.currentTimeMinutes >= startMinutes &&
    props.currentTimeMinutes <= endMinutes;
  const todayColumnIndex =
    activeView === "day" || dayLabels.length !== 7
      ? 0
      : (CURRENT_DAY_OF_WEEK - firstDayOfWeek + 7) % 7;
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
      fontFamily: config.typography.fontFamily.sans.join(", "),
      color: schemeTokens.foreground,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, config.typography.fontFamily.sans, schemeTokens.foreground, props.style]);

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;

  return (
    <SurfaceFrame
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
          style={{ fontSize: tokens.typography.sm.fontSize, fontWeight: 600 }}
        >
          Schedule
        </TextPrimitive>

        <Box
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
            return (
              <PressablePrimitive
                ariaSelected={isSelected}
                key={mode.id}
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
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: isSelected ? 600 : 500,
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
                <PressablePrimitive
                  key={event.id}
                  onHoverIn={() => {
                    setHoveredEventId(event.id);
                  }}
                  onHoverOut={() => {
                    setHoveredEventId((prev) => (prev === event.id ? null : prev));
                  }}
                  onPress={() => {
                    handleSelectEvent(event);
                  }}
                  role="listitem"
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
                    textAlign: "left",
                    width: "100%",
                    cursor: "pointer",
                    transform:
                      isEventHovered && !reducedMotion ? "translateY(-1px)" : "translateY(0)",
                    boxShadow: isEventHovered ? `0 4px 12px ${schemeTokens.scrim}` : undefined,
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={prefix !== undefined ? `${prefix}event-${event.id}` : undefined}
                  type="button"
                >
                  <Box style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <TextPrimitive
                      as="span"
                      style={{ fontSize: tokens.typography.sm.fontSize, fontWeight: 600 }}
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
                    }}
                  >
                    {`${dayName} ${formatScheduleTime(event.startMinutes)}–${formatScheduleTime(event.endMinutes)}`}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })
          )}
        </Box>
      ) : (
        <Box
          key={activeView}
          style={{
            display: "flex",
            flexDirection: "row",
            width: "100%",
            position: "relative",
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
                  paddingRight: tokens.spacing["2"] ?? 8,
                  boxSizing: "border-box",
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foregroundMuted,
                    fontFamily: config.typography.fontFamily.mono.join(", "),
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
                          fontWeight: 600,
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {col.label}
                      </TextPrimitive>
                    </Box>
                  ) : null}

                  <Box
                    style={{
                      position: "relative",
                      height: gridHeight,
                      borderWidth: 0,
                      borderLeftWidth: 1,
                      borderStyle: "solid",
                      borderLeftColor: schemeTokens.borderSubtle,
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
                          ariaHidden
                          style={{
                            position: "absolute",
                            left: -4,
                            top: -3,
                            width: 8,
                            height: 8,
                            borderRadius: tokens.radii.full,
                            backgroundColor: schemeTokens.ramps.danger.step9,
                            animation: reducedMotion
                              ? undefined
                              : "vx-pulse-ring 1.8s var(--vx-motion-ease-standard) infinite",
                          }}
                        />
                        <Box
                          style={{
                            position: "absolute",
                            left: -4,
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
                      const clampedStart = Math.max(startMinutes, layoutItem.startMinutes);
                      const clampedEnd = Math.min(endMinutes, layoutItem.endMinutes);
                      if (clampedEnd <= clampedStart) {
                        return null;
                      }
                      const topPx = ((clampedStart - startMinutes) / totalMinutesSpan) * gridHeight;
                      const heightPx = Math.max(
                        20,
                        ((clampedEnd - clampedStart) / totalMinutesSpan) * gridHeight,
                      );
                      const widthPct = 100 / layoutItem.totalColumns;
                      const leftPct = layoutItem.column * widthPct;
                      const eventTone = original.tone ?? tone;
                      const isEventHovered = hoveredEventId === original.id;

                      return (
                        <PressablePrimitive
                          key={original.id}
                          onHoverIn={() => {
                            setHoveredEventId(original.id);
                          }}
                          onHoverOut={() => {
                            setHoveredEventId((prev) => (prev === original.id ? null : prev));
                          }}
                          onPress={() => {
                            handleSelectEvent(original);
                          }}
                          style={{
                            position: "absolute",
                            top: topPx,
                            height: heightPx,
                            left: `${String(leftPct)}%`,
                            width: `${String(widthPct)}%`,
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
                            textAlign: "left",
                            cursor: "pointer",
                            zIndex: isEventHovered ? 2 : 1,
                            transform:
                              isEventHovered && !reducedMotion
                                ? "translateY(-1px)"
                                : "translateY(0)",
                            boxShadow: isEventHovered
                              ? `0 4px 12px ${schemeTokens.scrim}`
                              : undefined,
                            transition: reducedMotion
                              ? undefined
                              : "transform 140ms ease-out, box-shadow 140ms ease-out",
                          }}
                          testId={
                            prefix !== undefined ? `${prefix}event-${original.id}` : undefined
                          }
                          type="button"
                        >
                          <TextPrimitive
                            as="span"
                            style={{ fontSize: tokens.typography.xs.fontSize, fontWeight: 600 }}
                          >
                            {original.title}
                          </TextPrimitive>
                        </PressablePrimitive>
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
