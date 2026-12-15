import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion, useSlidingIndicator } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { NotificationCenterProps } from "../types/notification-center-props.js";
import type { NotificationFilter } from "../types/notification-filter.js";
import type { NotificationItem } from "../types/notification-item.js";

function focusTabButton(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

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
  const sansFont = config.typography.fontFamily.sans.join(", ");
  const staggerDelay = useStaggerDelay(index, {
    reducedMotion,
    durationScale: config.motion.durationScale,
  });

  const tone = item.tone ?? "brand";
  const indicatorColor = schemeTokens.ramps[tone].step9;
  const [archiving, setArchiving] = useState<boolean>(false);

  return (
    <Box
      as="li"
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: tokens.spacing["3"] ?? 12,
        paddingInline: tokens.spacing["4"] ?? 16,
        paddingBlock: tokens.spacing["3"] ?? 12,
        borderBottomWidth: 1,
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        backgroundColor: item.read ? "transparent" : schemeTokens.ramps.brand.step2,
        opacity: archiving ? 0 : 1,
        transform: archiving && !reducedMotion ? "translate3d(16px, 0, 0)" : "translate3d(0, 0, 0)",
        transition: reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-exit) var(--vx-motion-ease-exit), transform var(--vx-motion-duration-exit) var(--vx-motion-ease-exit)",
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
        animationDelay: staggerDelay,
      }}
      testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
    >
      <PressablePrimitive
        onPress={() => {
          onSelect?.(item);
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
          textAlign: "left",
          cursor: onSelect !== undefined ? "pointer" : "default",
        }}
        testId={testId !== undefined ? `${testId}-select-${item.id}` : undefined}
        type="button"
      >
        <Box
          ariaHidden
          style={{
            position: "relative",
            width: 8,
            height: 8,
            marginTop: 6,
            borderRadius: tokens.radii.full,
            backgroundColor: item.read ? "transparent" : indicatorColor,
            flexShrink: 0,
          }}
        >
          {!item.read && !reducedMotion ? (
            <Box
              ariaHidden
              style={{
                position: "absolute",
                inset: -3,
                borderRadius: tokens.radii.full,
                borderWidth: 1.5,
                borderStyle: "solid",
                borderColor: indicatorColor,
                pointerEvents: "none",
                animation: "vx-pulse-ring 1.8s var(--vx-motion-ease-standard) infinite",
              }}
            />
          ) : null}
        </Box>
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
        }}
      >
        {!item.read && onMarkRead !== undefined ? (
          <PressablePrimitive
            ariaLabel={`Mark ${item.title} as read`}
            onPress={() => {
              onMarkRead(item.id);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: tokens.spacing["1"] ?? 4,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.borderSubtle,
              backgroundColor: "transparent",
              cursor: "pointer",
            }}
            testId={testId !== undefined ? `${testId}-mark-read-${item.id}` : undefined}
            type="button"
          >
            <StructuralIcon
              color={schemeTokens.foregroundMuted}
              name="check"
              size={12}
              strokeWidth={config.icons.strokeWidth}
            />
          </PressablePrimitive>
        ) : null}

        {onArchive !== undefined ? (
          <PressablePrimitive
            ariaLabel={`Archive ${item.title}`}
            onPress={() => {
              setArchiving(true);
              onArchive(item.id);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: tokens.spacing["1"] ?? 4,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.borderSubtle,
              backgroundColor: "transparent",
              cursor: "pointer",
            }}
            testId={testId !== undefined ? `${testId}-archive-${item.id}` : undefined}
            type="button"
          >
            <StructuralIcon
              color={schemeTokens.foregroundMuted}
              name="trash"
              size={12}
              strokeWidth={config.icons.strokeWidth}
            />
          </PressablePrimitive>
        ) : null}
      </Box>
    </Box>
  );
}

export function NotificationCenter(props: NotificationCenterProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily.sans.join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [internalFilter, setInternalFilter] = useState<NotificationFilter>(
    props.defaultFilter ?? "all",
  );
  const filterTabListRef = useRef<unknown>(null);
  const filterTabRefs = useRef<Record<NotificationFilter, unknown>>({ all: null, unread: null });
  const [activeTabElement, setActiveTabElement] = useState<unknown>(null);
  const activeFilter = props.filter ?? internalFilter;
  const filterIndicator = useSlidingIndicator({
    containerRef: filterTabListRef,
    activeElement: activeTabElement,
    reducedMotion,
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
      if (props.filter === undefined) {
        setInternalFilter(nextFilter);
      }
      setActiveTabElement(filterTabRefs.current[nextFilter]);
      props.onFilterChange?.(nextFilter);
    },
    [props],
  );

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
              ref={filterTabListRef}
              role="tablist"
              style={{
                position: "relative",
                display: "inline-flex",
                flexDirection: "row",
                gap: tokens.spacing["1"] ?? 4,
              }}
            >
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.ramps.brand.step7,
                  backgroundColor: schemeTokens.ramps.brand.step3,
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
                        focusTabButton(filterTabRefs.current[nextTab]);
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
                      paddingInline: tokens.spacing["2"] ?? 8,
                      paddingBlock: tokens.spacing["1"] ?? 4,
                      borderRadius: tokens.radii.sm,
                      borderWidth: 1,
                      borderStyle: "solid",
                      borderColor:
                        selected && !filterIndicator.ready
                          ? schemeTokens.ramps.brand.step7
                          : schemeTokens.borderSubtle,
                      backgroundColor:
                        selected && !filterIndicator.ready
                          ? schemeTokens.ramps.brand.step3
                          : "transparent",
                      cursor: "pointer",
                      transition: reducedMotion
                        ? undefined
                        : "border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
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
                        color: selected
                          ? schemeTokens.ramps.brand.step11
                          : schemeTokens.foregroundMuted,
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
                onPress={props.onMarkAllRead}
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

        {groupedEntries.length === 0 ? (
          <Box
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
          <Box style={{ display: "flex", flexDirection: "column" }}>
            {groupedEntries.map(([category, groupItems]) => (
              <Box key={category} style={{ display: "flex", flexDirection: "column" }}>
                <Box
                  style={{
                    paddingInline: tokens.spacing["4"] ?? 16,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    backgroundColor: schemeTokens.ramps.neutral.step2,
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
