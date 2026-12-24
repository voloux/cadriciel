import { useCallback, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { usePullToRefresh } from "../../../hooks/use-pull-to-refresh/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { Spinner } from "../../spinner/index.js";
import { NotificationCenterController } from "../controllers/notification_center_controller.js";
import { NotificationCenterStyleResolver } from "../styles/notification_center_style_resolver.js";
import { NotificationRow } from "./NotificationRow.js";

import type { ReactElement } from "react";

import type { NotificationCenterProps } from "../types/notification_center_props.js";
import type { NotificationCenterState } from "../types/notification_center_state.js";
import type { NotificationFilter } from "../types/notification_filter.js";

export function NotificationCenter(props: NotificationCenterProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();

  const [, controller] = useMvcController<NotificationCenterState, NotificationCenterController>(
    () =>
      NotificationCenterController.create({
        filter: props.filter,
        defaultFilter: props.defaultFilter,
      }),
    (activeController) => {
      activeController.syncOptions({ filter: props.filter, defaultFilter: props.defaultFilter });
    },
  );

  const regionRef = useRef<unknown>(null);
  useFocusRecovery(regionRef);
  const listContainerRef = useRef<unknown>(null);
  const filterTabListRef = useRef<unknown>(null);
  const filterTabRefs = useRef<Record<NotificationFilter, unknown>>({ all: null, unread: null });
  const [activeTabElement, setActiveTabElement] = useState<unknown>(null);
  const activeFilter = controller.getActiveFilter();
  const filterIndicator = useSlidingIndicator({
    containerRef: filterTabListRef,
    activeElement: activeTabElement,
    reducedMotion,
  });

  const isListAtTop = useCallback(
    (): boolean => NotificationCenterController.isListAtTop(listContainerRef.current),
    [],
  );

  const pullToRefresh = usePullToRefresh({
    enabled: props.onRefresh !== undefined,
    refreshing: props.refreshing,
    isAtTop: isListAtTop,
    onRefresh: props.onRefresh,
  });

  const unreadCount = useMemo(() => controller.countUnread(props.items), [controller, props.items]);

  const filteredItems = useMemo(
    () => controller.filterItems(props.items, activeFilter),
    [activeFilter, controller, props.items],
  );

  const groupedEntries = useMemo(
    () => controller.groupItems(filteredItems),
    [controller, filteredItems],
  );

  const refreshing = props.refreshing === true;
  const pullLabel = controller.resolvePullLabel(refreshing, pullToRefresh.isReady);

  const styles = NotificationCenterStyleResolver.instance.resolve({
    config,
    tokens,
    scheme,
    unreadCount,
    refreshing,
    pullDistance: pullToRefresh.pullDistance,
    reducedMotion,
    style: props.style,
  });

  return (
    <SurfaceFrame
      emphasis="outline"
      id={props.id}
      radius={tokens.radii.lg}
      style={styles.frameStyle}
      testID={props.testId}
      tier="raised"
    >
      <Box
        ariaLabel={props.ariaLabel ?? "Notification center"}
        ref={regionRef}
        role="region"
        style={styles.regionStyle}
      >
        <Box style={styles.headerRowStyle}>
          <Box style={styles.titleGroupStyle}>
            <TextPrimitive as="span" style={styles.titleTextStyle}>
              {props.title ?? messages.notificationsRegion}
            </TextPrimitive>
            <Box
              style={styles.unreadBadgeStyle}
              testId={props.testId !== undefined ? `${props.testId}-unread-badge` : undefined}
            >
              <TextPrimitive as="span" style={styles.unreadBadgeTextStyle}>
                {String(unreadCount)}
              </TextPrimitive>
            </Box>
          </Box>

          <Box style={styles.controlsRowStyle}>
            <Box
              ariaLabel="Notification filter"
              ref={filterTabListRef}
              role="tablist"
              style={styles.filterListStyle}
            >
              <Box
                ariaHidden
                style={{
                  ...styles.filterIndicatorBaseStyle,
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
                      controller.handleFilterKeyDown(event, tab, filterTabRefs.current, {
                        onHaptic: tactile.trigger,
                        onFilterChange: props.onFilterChange,
                        onActiveTabElementChange: setActiveTabElement,
                      });
                    }}
                    onPress={() => {
                      controller.selectFilter(tab, {
                        onHaptic: tactile.trigger,
                        onFilterChange: props.onFilterChange,
                        onActiveTabElementChange: setActiveTabElement,
                        tabNode: filterTabRefs.current[tab],
                      });
                    }}
                    ref={(node) => {
                      filterTabRefs.current[tab] = node;
                      if (selected && node !== null && node !== activeTabElement) {
                        setActiveTabElement(node);
                      }
                    }}
                    role="tab"
                    style={styles.resolveFilterTabStyle(selected, filterIndicator.ready)}
                    testId={
                      props.testId !== undefined ? `${props.testId}-filter-${tab}` : undefined
                    }
                    type="button"
                  >
                    <TextPrimitive as="span" style={styles.resolveFilterTabTextStyle(selected)}>
                      {tab === "all" ? "All" : "Unread"}
                    </TextPrimitive>
                  </PressablePrimitive>
                );
              })}
            </Box>

            {props.onMarkAllRead !== undefined && unreadCount > 0 ? (
              <PressablePrimitive
                expandHitTarget
                onPress={() => {
                  controller.handleMarkAllRead(props.onMarkAllRead, tactile.trigger);
                }}
                style={styles.markAllButtonStyle}
                testId={props.testId !== undefined ? `${props.testId}-mark-all-read` : undefined}
                type="button"
              >
                <TextPrimitive as="span" style={styles.markAllTextStyle}>
                  Mark all read
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
          </Box>
        </Box>

        {pullToRefresh.pullDistance > 0 || refreshing ? (
          <Box
            ariaLive="polite"
            role="status"
            style={styles.pullRefreshStyle}
            testId={props.testId !== undefined ? `${props.testId}-pull-refresh` : undefined}
          >
            {refreshing ? <Spinner size={14} tone="brand" /> : null}
            <TextPrimitive as="span" style={styles.pullRefreshTextStyle}>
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
            style={styles.emptyBoxStyle}
            testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
          >
            <TextPrimitive as="span" style={styles.emptyTitleTextStyle}>
              {props.emptyTitle ?? "You are all caught up"}
            </TextPrimitive>
            <TextPrimitive as="span" style={styles.emptyDescriptionTextStyle}>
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
            style={styles.listColumnStyle}
          >
            {groupedEntries.map((group) => (
              <Box key={group.category} style={styles.listColumnStyle}>
                <Box style={styles.categoryHeaderStyle}>
                  <TextPrimitive as="span" style={styles.categoryTextStyle}>
                    {group.category}
                  </TextPrimitive>
                </Box>

                <Box ariaLabel={group.category} as="ul" style={styles.groupListStyle}>
                  {group.items.map((item, itemIdx) => (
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
