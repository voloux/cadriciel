import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { usePullToRefresh } from "../../../hooks/use-pull-to-refresh.js";
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Spinner } from "../../spinner/index.js";

import type { ReactElement } from "react";

import type { NotificationCenterProps } from "../types/notification-center-props.js";
import type { NotificationFilter } from "../types/notification-filter.js";
import type { NotificationItem } from "../types/notification-item.js";

interface NotificationRowProps {
  readonly item: NotificationItem;
  readonly index: number;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onSelect: ((item: NotificationItem) => void) | undefined;
  readonly onMarkRead: ((id: string) => void) | undefined;
  readonly onArchive: ((id: string) => void) | undefined;
}

function NotificationRow(props: NotificationRowProps): ReactElement {
  const { item, index, reducedMotion, testId, onSelect, onMarkRead, onArchive } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const tactile = useTactileFeedback();
  const staggerDelay = useStaggerDelay(index, {
    reducedMotion,
    durationScale: config.motion.durationScale,
  });

  const tone = item.tone ?? "brand";
  const indicatorColor = schemeTokens.ramps[tone].step9;
  const [archiving, setArchiving] = useState<boolean>(false);
  const [rowHovered, setRowHovered] = useState<boolean>(false);
  const [actionFocused, setActionFocused] = useState<boolean>(false);
  const [hoveredBtn, setHoveredBtn] = useState<string | null>(null);
  const showRowActions = rowHovered || actionFocused;

  const canSwipeRead = !item.read && onMarkRead !== undefined;
  const canSwipeArchive = onArchive !== undefined;
  const swipeEnabled = canSwipeRead || canSwipeArchive;

  const swipe = useSwipeGesture({
    axis: "horizontal",
    enabled: swipeEnabled,
    allowPositive: canSwipeRead,
    allowNegative: canSwipeArchive,
    onSwipeCommit: (dir) => {
      if (dir === 1 && canSwipeRead) {
        onMarkRead(item.id);
      } else if (dir === -1 && canSwipeArchive) {
        setArchiving(true);
        onArchive(item.id);
      }
    },
  });

  const isRevealingRead = swipe.direction === 1 && canSwipeRead && swipe.offsetPx !== 0;
  const isRevealingArchive = swipe.direction === -1 && canSwipeArchive && swipe.offsetPx !== 0;

  let rowTransform = "translate3d(0, 0, 0)";
  if (archiving && !reducedMotion) {
    rowTransform = "translate3d(16px, 0, 0)";
  } else if (swipe.offsetPx !== 0) {
    rowTransform = `translate3d(${String(swipe.offsetPx)}px, 0, 0)`;
  }

  return (
    <Box
      as="li"
      style={{
        position: "relative",
        overflow: "hidden",
        borderWidth: 0,
        borderBottomWidth: 1,
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        opacity: archiving ? 0 : 1,
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
        animationDelay: staggerDelay,
      }}
      testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
    >
      {isRevealingRead || isRevealingArchive ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: isRevealingRead ? "flex-start" : "flex-end",
            paddingInline: tokens.spacing["4"] ?? 16,
            backgroundColor: isRevealingRead
              ? schemeTokens.ramps.brand.step3
              : schemeTokens.ramps.danger.step3,
            pointerEvents: "none",
          }}
        >
          <Icon
            color={
              isRevealingRead ? schemeTokens.ramps.brand.step11 : schemeTokens.ramps.danger.step11
            }
            name={isRevealingRead ? "check-lg" : "trash3"}
            size={15}
          />
        </Box>
      ) : null}
      <Box
        onLostPointerCapture={swipeEnabled ? swipe.handlers.onLostPointerCapture : undefined}
        onPointerCancel={swipeEnabled ? swipe.handlers.onPointerCancel : undefined}
        onPointerDown={swipeEnabled ? swipe.handlers.onPointerDown : undefined}
        onPointerEnter={() => {
          setRowHovered(true);
        }}
        onPointerLeave={() => {
          setRowHovered(false);
        }}
        onPointerMove={swipeEnabled ? swipe.handlers.onPointerMove : undefined}
        onPointerUp={swipeEnabled ? swipe.handlers.onPointerUp : undefined}
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: tokens.spacing["3"] ?? 12,
          paddingInline: tokens.spacing["4"] ?? 16,
          paddingBlock: tokens.spacing["3"] ?? 12,
          backgroundColor: rowHovered ? schemeTokens.ramps.neutral.step2 : schemeTokens.canvas,
          touchAction: swipeEnabled ? "pan-y" : undefined,
          transform: rowTransform,
          transition:
            !swipe.isSwiping && !reducedMotion
              ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-exit) var(--vx-motion-ease-exit), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
              : undefined,
        }}
      >
        <PressablePrimitive
          onPress={() => {
            if (onSelect !== undefined) {
              tactile.trigger("selection");
              onSelect(item);
            }
          }}
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "row",
            alignItems: "flex-start",
            gap: tokens.spacing["2"] ?? 8,
            borderWidth: 0,
            backgroundColor: "transparent",
            padding: 0,
            textAlign: "start",
            cursor: onSelect !== undefined ? "pointer" : "default",
          }}
          testId={testId !== undefined ? `${testId}-select-${item.id}` : undefined}
          type="button"
        >
          <Box
            ariaHidden={item.read ? true : undefined}
            ariaLabel={item.read ? undefined : "Unread"}
            role={item.read ? undefined : "img"}
            style={{
              position: "relative",
              width: 7,
              height: 7,
              marginTop: 6,
              borderRadius: tokens.radii.full,
              backgroundColor: item.read ? "transparent" : indicatorColor,
              flexShrink: 0,
            }}
          />
          <Box style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.sm.fontSize,
                fontWeight: resolveFontWeight(
                  item.read ? config.typography.weights.medium : config.typography.weights.semibold,
                ),
                color: schemeTokens.foreground,
              }}
            >
              {item.title}
            </TextPrimitive>
            {item.description !== undefined && item.description.length > 0 ? (
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  color: schemeTokens.foregroundMuted,
                }}
              >
                {item.description}
              </TextPrimitive>
            ) : null}
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.xs.fontSize,
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.foregroundMuted,
              }}
            >
              {item.timestamp}
            </TextPrimitive>
          </Box>
        </PressablePrimitive>

        <Box
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
            flexShrink: 0,
            opacity: showRowActions ? 1 : 0,
            transition: reducedMotion
              ? undefined
              : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
        >
          {!item.read && onMarkRead !== undefined ? (
            <PressablePrimitive
              ariaLabel={`Mark ${item.title} as read`}
              onBlur={() => {
                setActionFocused(false);
              }}
              onFocus={() => {
                setActionFocused(true);
              }}
              onHoverIn={() => {
                setHoveredBtn("read");
              }}
              onHoverOut={() => {
                setHoveredBtn(null);
              }}
              onPress={() => {
                tactile.trigger("selection");
                onMarkRead(item.id);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 26,
                height: 26,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor:
                  hoveredBtn === "read" ? schemeTokens.ramps.neutral.step3 : "transparent",
                cursor: "pointer",
              }}
              testId={testId !== undefined ? `${testId}-mark-read-${item.id}` : undefined}
              type="button"
            >
              <Icon color={schemeTokens.foregroundMuted} name="check-lg" size={12} />
            </PressablePrimitive>
          ) : null}

          {onArchive !== undefined ? (
            <PressablePrimitive
              ariaLabel={`Archive ${item.title}`}
              onBlur={() => {
                setActionFocused(false);
              }}
              onFocus={() => {
                setActionFocused(true);
              }}
              onHoverIn={() => {
                setHoveredBtn("archive");
              }}
              onHoverOut={() => {
                setHoveredBtn(null);
              }}
              onPress={() => {
                tactile.trigger("impactMedium");
                setArchiving(true);
                onArchive(item.id);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 26,
                height: 26,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor:
                  hoveredBtn === "archive" ? schemeTokens.ramps.neutral.step3 : "transparent",
                cursor: "pointer",
              }}
              testId={testId !== undefined ? `${testId}-archive-${item.id}` : undefined}
              type="button"
            >
              <Icon color={schemeTokens.foregroundMuted} name="trash3" size={12} />
            </PressablePrimitive>
          ) : null}
        </Box>
      </Box>
    </Box>
  );
}

export function NotificationCenter(props: NotificationCenterProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();

  const [internalFilter, setInternalFilter] = useState<NotificationFilter>(
    props.defaultFilter ?? "all",
  );
  const listContainerRef = useRef<unknown>(null);
  const filterTabListRef = useRef<unknown>(null);
  const filterTabRefs = useRef<Record<NotificationFilter, unknown>>({ all: null, unread: null });
  const [activeTabElement, setActiveTabElement] = useState<unknown>(null);
  const activeFilter = props.filter ?? internalFilter;
  const filterIndicator = useSlidingIndicator({
    containerRef: filterTabListRef,
    activeElement: activeTabElement,
    reducedMotion,
  });

  const isListAtTop = useCallback((): boolean => {
    const node = listContainerRef.current;
    if (typeof node === "object" && node !== null && "scrollTop" in node) {
      const top = node.scrollTop;
      if (typeof top === "number") {
        return top <= 0;
      }
    }
    return true;
  }, []);

  const pullToRefresh = usePullToRefresh({
    enabled: props.onRefresh !== undefined,
    refreshing: props.refreshing,
    isAtTop: isListAtTop,
    onRefresh: props.onRefresh,
  });

  const unreadCount = useMemo(() => {
    let count = 0;
    for (const item of props.items) {
      if (!item.read) {
        count += 1;
      }
    }
    return count;
  }, [props.items]);

  const filteredItems = useMemo(() => {
    if (activeFilter === "unread") {
      return props.items.filter((item) => !item.read);
    }
    return props.items;
  }, [activeFilter, props.items]);

  const groupedEntries = useMemo(() => {
    const groups = new Map<string, NotificationItem[]>();
    for (const item of filteredItems) {
      const category =
        item.category !== undefined && item.category.length > 0 ? item.category : "General";
      const existing = groups.get(category);
      if (existing !== undefined) {
        existing.push(item);
      } else {
        groups.set(category, [item]);
      }
    }
    return [...groups.entries()];
  }, [filteredItems]);

  const handleFilterChange = useCallback(
    (nextFilter: NotificationFilter): void => {
      tactile.trigger("selection");
      if (props.filter === undefined) {
        setInternalFilter(nextFilter);
      }
      setActiveTabElement(filterTabRefs.current[nextFilter]);
      props.onFilterChange?.(nextFilter);
    },
    [props, tactile],
  );

  let pullLabel = "Pull to refresh";
  if (props.refreshing === true) {
    pullLabel = "Refreshing…";
  } else if (pullToRefresh.isReady) {
    pullLabel = "Release to refresh";
  }

  return (
    <SurfaceFrame
      emphasis="outline"
      id={props.id}
      radius={tokens.radii.lg}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        boxSizing: "border-box",
        overflow: "hidden",
        ...props.style,
      }}
      testID={props.testId}
      tier="raised"
    >
      <Box
        ariaLabel={props.ariaLabel ?? "Notification center"}
        role="region"
        style={{ display: "flex", flexDirection: "column", width: "100%" }}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingInline: tokens.spacing["4"] ?? 16,
            paddingBlock: tokens.spacing["3"] ?? 12,
            borderWidth: 0,
            borderBottomWidth: 1,
            borderStyle: "solid",
            borderBottomColor: schemeTokens.borderSubtle,
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
            }}
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.md.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                color: schemeTokens.foreground,
              }}
            >
              {props.title ?? "Notifications"}
            </TextPrimitive>
            <Box
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 20,
                paddingInline: 6,
                paddingBlock: 2,
                borderRadius: tokens.radii.full,
                backgroundColor:
                  unreadCount > 0
                    ? schemeTokens.ramps.brand.step9
                    : schemeTokens.ramps.neutral.step3,
              }}
              testId={props.testId !== undefined ? `${props.testId}-unread-badge` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  fontVariantNumeric: "tabular-nums",
                  color:
                    unreadCount > 0
                      ? schemeTokens.ramps.brand.onSolid
                      : schemeTokens.foregroundMuted,
                }}
              >
                {String(unreadCount)}
              </TextPrimitive>
            </Box>
          </Box>

          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
            }}
          >
            <Box
              ariaLabel="Notification filter"
              ref={filterTabListRef}
              role="tablist"
              style={{
                position: "relative",
                display: "inline-flex",
                flexDirection: "row",
                padding: 3,
                borderRadius: tokens.radii.md,
                backgroundColor: schemeTokens.ramps.neutral.step3,
                gap: 2,
              }}
            >
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: schemeTokens.canvas,
                  boxShadow:
                    scheme === "dark"
                      ? "0 1px 2px rgba(0, 0, 0, 0.32)"
                      : "0 1px 2px rgba(0, 0, 0, 0.08)",
                  boxSizing: "border-box",
                  pointerEvents: "none",
                  zIndex: 0,
                  opacity: filterIndicator.ready ? 1 : 0,
                  transform: filterIndicator.indicatorStyle.transform,
                  width: filterIndicator.indicatorStyle.width,
                  height: filterIndicator.indicatorStyle.height,
                  transition: filterIndicator.indicatorStyle.transition,
                }}
              />
              {(["all", "unread"] as const).map((tab) => {
                const selected = activeFilter === tab;
                return (
                  <PressablePrimitive
                    key={tab}
                    ariaSelected={selected}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                        event.preventDefault();
                        const nextTab: NotificationFilter = tab === "all" ? "unread" : "all";
                        handleFilterChange(nextTab);
                        focusDomElement(filterTabRefs.current[nextTab]);
                      }
                    }}
                    onPress={() => {
                      handleFilterChange(tab);
                    }}
                    ref={(node) => {
                      filterTabRefs.current[tab] = node;
                      if (selected && node !== null && node !== activeTabElement) {
                        setActiveTabElement(node);
                      }
                    }}
                    role="tab"
                    style={{
                      position: "relative",
                      zIndex: 1,
                      display: "inline-flex",
                      alignItems: "center",
                      paddingInline: tokens.spacing["2.5"] ?? 10,
                      paddingBlock: tokens.spacing["1"] ?? 4,
                      borderRadius: tokens.radii.sm,
                      borderWidth: 0,
                      backgroundColor:
                        selected && !filterIndicator.ready ? schemeTokens.canvas : "transparent",
                      boxShadow:
                        selected && !filterIndicator.ready
                          ? "0 1px 2px rgba(0, 0, 0, 0.14)"
                          : undefined,
                      cursor: "pointer",
                      transition: reducedMotion
                        ? undefined
                        : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    }}
                    testId={
                      props.testId !== undefined ? `${props.testId}-filter-${tab}` : undefined
                    }
                    type="button"
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: sansFont,
                        fontSize: tokens.typography.xs.fontSize,
                        fontWeight: resolveFontWeight(
                          selected
                            ? config.typography.weights.semibold
                            : config.typography.weights.medium,
                        ),
                        color: selected ? schemeTokens.foreground : schemeTokens.foregroundMuted,
                      }}
                    >
                      {tab === "all" ? "All" : "Unread"}
                    </TextPrimitive>
                  </PressablePrimitive>
                );
              })}
            </Box>

            {props.onMarkAllRead !== undefined && unreadCount > 0 ? (
              <PressablePrimitive
                onPress={() => {
                  tactile.trigger("impactLight");
                  props.onMarkAllRead?.();
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                  cursor: "pointer",
                }}
                testId={props.testId !== undefined ? `${props.testId}-mark-all-read` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: schemeTokens.ramps.brand.step11,
                  }}
                >
                  Mark all read
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
          </Box>
        </Box>

        {pullToRefresh.pullDistance > 0 || props.refreshing === true ? (
          <Box
            ariaLive="polite"
            role="status"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: tokens.spacing["2"] ?? 8,
              height:
                props.refreshing === true
                  ? 36
                  : Math.max(24, Math.round(pullToRefresh.pullDistance)),
              borderWidth: 0,
              borderBottomWidth: 1,
              borderStyle: "solid",
              borderBottomColor: schemeTokens.borderSubtle,
              backgroundColor: schemeTokens.ramps.neutral.step2,
            }}
            testId={props.testId !== undefined ? `${props.testId}-pull-refresh` : undefined}
          >
            {props.refreshing === true ? <Spinner size={14} tone="brand" /> : null}
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.xs.fontSize,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {pullLabel}
            </TextPrimitive>
          </Box>
        ) : null}

        {groupedEntries.length === 0 ? (
          <Box
            onPointerCancel={
              props.onRefresh !== undefined ? pullToRefresh.handlers.onPointerCancel : undefined
            }
            onPointerDown={
              props.onRefresh !== undefined ? pullToRefresh.handlers.onPointerDown : undefined
            }
            onPointerMove={
              props.onRefresh !== undefined ? pullToRefresh.handlers.onPointerMove : undefined
            }
            onPointerUp={
              props.onRefresh !== undefined ? pullToRefresh.handlers.onPointerUp : undefined
            }
            ref={listContainerRef}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              paddingBlock: tokens.spacing["8"] ?? 32,
              paddingInline: tokens.spacing["4"] ?? 16,
              gap: tokens.spacing["1"] ?? 4,
              textAlign: "center",
            }}
            testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.sm.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                color: schemeTokens.foreground,
              }}
            >
              {props.emptyTitle ?? "You are all caught up"}
            </TextPrimitive>
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.xs.fontSize,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {props.emptyDescription ?? "No notifications to display."}
            </TextPrimitive>
          </Box>
        ) : (
          <Box
            onPointerCancel={
              props.onRefresh !== undefined ? pullToRefresh.handlers.onPointerCancel : undefined
            }
            onPointerDown={
              props.onRefresh !== undefined ? pullToRefresh.handlers.onPointerDown : undefined
            }
            onPointerMove={
              props.onRefresh !== undefined ? pullToRefresh.handlers.onPointerMove : undefined
            }
            onPointerUp={
              props.onRefresh !== undefined ? pullToRefresh.handlers.onPointerUp : undefined
            }
            ref={listContainerRef}
            style={{ display: "flex", flexDirection: "column" }}
          >
            {groupedEntries.map(([category, groupItems]) => (
              <Box key={category} style={{ display: "flex", flexDirection: "column" }}>
                <Box
                  style={{
                    paddingInline: tokens.spacing["4"] ?? 16,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    backgroundColor: schemeTokens.ramps.neutral.step2,
                    borderWidth: 0,
                    borderBottomWidth: 1,
                    borderStyle: "solid",
                    borderBottomColor: schemeTokens.borderSubtle,
                  }}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: sansFont,
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.semibold),
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    {category}
                  </TextPrimitive>
                </Box>

                <Box
                  ariaLabel={category}
                  as="ul"
                  style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  {groupItems.map((item, itemIdx) => (
                    <NotificationRow
                      index={itemIdx}
                      item={item}
                      key={item.id}
                      onArchive={props.onArchive}
                      onMarkRead={props.onMarkRead}
                      onSelect={props.onSelect}
                      reducedMotion={reducedMotion}
                      testId={props.testId}
                    />
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </SurfaceFrame>
  );
}
