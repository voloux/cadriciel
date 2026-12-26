import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  BrowserNodeGuard,
  DevDiagnosticsController,
  SelectionModel,
  useMvcController,
  ViewportWindowController,
} from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  ScrollViewPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { usePullToRefresh } from "../../../hooks/use-pull-to-refresh/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  DomInteractionController,
  FontWeightStyleResolver,
  RowHeightStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { ListController } from "../controllers/list_controller.js";
import { ListStyleResolver } from "../styles/list_style_resolver.js";
import { ListRow } from "./ListRow.js";

import type { ReactElement, ReactNode } from "react";

import type { RovingFocusKey } from "@voloux/ui/core";

import type { ListProps } from "../types/list_props.js";
import type { ListScrollMetrics } from "../types/list_scroll_metrics.js";
import type { ListState } from "../types/list_state.js";

export function List<T = unknown>(props: ListProps<T>): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const sectionHeaderId = useId();

  const scrollElementRef = useRef<unknown>(null);
  const rowNodesRef = useRef<Map<number, unknown>>(new Map());
  const pendingFocusRef = useRef<number | null>(null);
  const [hasBeenEntered, setHasBeenEntered] = useState(false);
  const prevRenderItemRef = useRef<unknown>(props.renderItem);
  const renderItemChangesRef = useRef(0);
  const selectionMode = props.selectionMode ?? "none";
  const isSelectable = selectionMode !== "none";
  const isSelectionControlled = props.selectedKeys !== undefined;
  const wasSelectionControlledRef = useRef(isSelectionControlled);
  const [uncontrolledSelectedKeys, setUncontrolledSelectedKeys] = useState<readonly string[]>(
    () => props.defaultSelectedKeys ?? [],
  );
  const anchorKeyRef = useRef<string | null>(null);
  const activeSelectedKeys = useMemo(
    () => (isSelectionControlled ? (props.selectedKeys ?? []) : uncontrolledSelectedKeys),
    [isSelectionControlled, props.selectedKeys, uncontrolledSelectedKeys],
  );
  const selectedKeySet = useMemo(() => new Set(activeSelectedKeys), [activeSelectedKeys]);

  const { items, sections } = props;
  const hasSections = sections !== undefined && sections.length > 0;
  const itemHeight = props.itemHeight ?? RowHeightStyleResolver.resolve(tokens, ["md"], "3");
  const viewportHeight = props.viewportHeight ?? 320;
  const overscan = props.overscan ?? 3;
  const isHorizontal = props.horizontal === true;
  const isInset = props.inset === true;
  const endReachedThreshold = props.endReachedThreshold ?? 48;

  const { getItemKey, onEndReached, onRefresh, onSelectionChange, ref: forwardedRef } = props;

  useEffect(() => {
    DevDiagnosticsController.warnControlledSwitch(
      "List",
      "selectedKeys",
      wasSelectionControlledRef.current,
      isSelectionControlled,
    );
    wasSelectionControlledRef.current = isSelectionControlled;
  }, [isSelectionControlled]);

  const entries = useMemo(
    () => ListController.createEntries({ getItemKey, items, sections }),
    [getItemKey, items, sections],
  );
  const itemKeys = useMemo(() => entries.map((entry) => entry.key), [entries]);
  // Rows of short lists are as tall as they need to be. Only the rows in view of a long list are
  // rendered, so they all have the same height.
  const longestPlainList = 50;
  const isWindowed = !hasSections && entries.length > longestPlainList;

  useEffect(() => {
    if (isWindowed) {
      if (prevRenderItemRef.current !== props.renderItem) {
        renderItemChangesRef.current += 1;
        if (renderItemChangesRef.current >= 2) {
          DevDiagnosticsController.warnUnstableVirtualRenderer("List", "renderItem");
        }
      }
      prevRenderItemRef.current = props.renderItem;
    }
  });

  const commitSelection = useCallback(
    (nextKeys: readonly string[]): void => {
      if (!isSelectionControlled) {
        setUncontrolledSelectedKeys(nextKeys);
      }
      onSelectionChange?.(nextKeys);
    },
    [isSelectionControlled, onSelectionChange],
  );

  const handleSelectItemKey = useCallback(
    (key: string, shiftRange: boolean): void => {
      if (selectionMode === "none") {
        return;
      }
      const selModel = new SelectionModel({
        items: itemKeys,
        mode: selectionMode,
        initialSelected: activeSelectedKeys,
      });
      selModel.setAnchorKey(anchorKeyRef.current);
      const next = shiftRange ? selModel.selectRange(key, itemKeys) : selModel.toggle(key);
      anchorKeyRef.current = selModel.getAnchorKey();
      commitSelection(next);
    },
    [activeSelectedKeys, commitSelection, itemKeys, selectionMode],
  );

  const handleSelectAllItems = useCallback((): void => {
    if (selectionMode !== "multiple") {
      return;
    }
    const selModel = new SelectionModel({
      items: itemKeys,
      mode: selectionMode,
      initialSelected: activeSelectedKeys,
    });
    const chosen = new Set(activeSelectedKeys);
    const next = selModel.selectAll(itemKeys);
    if (!next.every((key) => chosen.has(key))) {
      commitSelection(next);
    }
  }, [activeSelectedKeys, commitSelection, itemKeys, selectionMode]);

  const [state, controller] = useMvcController<ListState, ListController>(
    () =>
      new ListController({
        itemKeys,
        totalCount: entries.length,
        itemHeight,
        viewportHeight,
        overscan,
        horizontal: isHorizontal,
      }),
    (ctrl) => {
      ctrl.syncOptions({
        itemKeys,
        totalCount: entries.length,
        itemHeight,
        viewportHeight,
        overscan,
        horizontal: isHorizontal,
      });
    },
  );

  const assignScrollRef = useCallback(
    (node: unknown): void => {
      scrollElementRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  useLayoutEffect(() => {
    if (!isWindowed) {
      return undefined;
    }
    const node = scrollElementRef.current;
    const measure = (): void => {
      controller.measureViewportNode(node);
    };
    measure();
    const ResizeObserverCtor =
      "ResizeObserver" in globalThis && typeof globalThis.ResizeObserver === "function"
        ? globalThis.ResizeObserver
        : undefined;
    if (ResizeObserverCtor === undefined || !BrowserNodeGuard.isElement(node)) {
      return undefined;
    }
    const observer = new ResizeObserverCtor(measure);
    observer.observe(node);
    return (): void => {
      observer.disconnect();
    };
  }, [controller, isHorizontal, isWindowed]);

  useLayoutEffect(() => {
    const pendingIndex = pendingFocusRef.current;
    if (pendingIndex !== null) {
      pendingFocusRef.current = null;
      DomInteractionController.focusDomElement(rowNodesRef.current.get(pendingIndex));
    }
  }, [state.activeIndex]);

  useFocusRecovery(scrollElementRef);

  const firstSelectedIndex = useMemo(
    () => (isSelectable ? itemKeys.findIndex((key) => selectedKeySet.has(key)) : -1),
    [isSelectable, itemKeys, selectedKeySet],
  );
  // Tab enters a list at its selected row, and later at the row it was left from.
  const tabStopIndex =
    hasBeenEntered || firstSelectedIndex === -1 ? state.activeIndex : firstSelectedIndex;

  const handleRowNode = useCallback((index: number, node: unknown): void => {
    if (node === null) {
      rowNodesRef.current.delete(index);
    } else {
      rowNodesRef.current.set(index, node);
    }
  }, []);

  const handleRowFocus = useCallback(
    (index: number): void => {
      setHasBeenEntered(true);
      controller.setActiveIndex(index);
    },
    [controller],
  );

  const handleRowMove = useCallback(
    (key: RovingFocusKey, extendsRange: boolean): void => {
      const nextIndex = controller.moveFocus(key);
      const nextNode = rowNodesRef.current.get(nextIndex);
      if (nextNode === undefined) {
        // Out of view and not rendered yet. The active row always is, a moment from now.
        pendingFocusRef.current = nextIndex;
      } else {
        DomInteractionController.focusDomElement(nextNode);
      }
      const nextKey = itemKeys[nextIndex];
      if (extendsRange && nextKey !== undefined) {
        handleSelectItemKey(nextKey, true);
      }
    },
    [controller, handleSelectItemKey, itemKeys],
  );

  const canPullToRefresh = onRefresh !== undefined && !isHorizontal;
  const pullToRefresh = usePullToRefresh({
    enabled: canPullToRefresh,
    refreshing: props.refreshing,
    isAtTop: () => controller.getScrollOffset() <= 0,
    onRefresh,
  });

  const handleScroll = useCallback(
    (metrics: ListScrollMetrics): void => {
      controller.handleScroll(metrics, { isHorizontal, endReachedThreshold, onEndReached });
    },
    [controller, isHorizontal, endReachedThreshold, onEndReached],
  );

  const sectionHeaderHeight =
    RowHeightStyleResolver.resolve(tokens, ["xs"], "2") + BorderStyleResolver.resolveWidth(tokens);
  const scrollStyle = useMemo(
    () => ({
      ...ListStyleResolver.resolveScrollStyle({
        isHorizontal,
        viewportHeight,
        explicitViewportHeight: props.viewportHeight,
        style: props.style,
      }),
      scrollPaddingTop: hasSections ? sectionHeaderHeight : undefined,
    }),
    [
      hasSections,
      isHorizontal,
      props.style,
      props.viewportHeight,
      sectionHeaderHeight,
      viewportHeight,
    ],
  );

  const renderRow = (index: number, hasDivider: boolean): ReactElement | null => {
    const entry = entries[index];
    if (entry === undefined) {
      return null;
    }
    return (
      <ListRow
        hasDivider={hasDivider}
        index={index}
        isFixedSize={isWindowed}
        isHorizontal={isHorizontal}
        isSelectable={isSelectable}
        isSelected={isSelectable && selectedKeySet.has(entry.key)}
        isTabStop={index === tabStopIndex}
        key={entry.key}
        onFocus={handleRowFocus}
        onMove={handleRowMove}
        onNode={handleRowNode}
        onSelect={handleSelectItemKey}
        onSelectAll={selectionMode === "multiple" ? handleSelectAllItems : undefined}
        rowCount={hasSections ? undefined : entries.length}
        rowKey={entry.key}
        size={isHorizontal && !isWindowed ? props.itemHeight : itemHeight}
        testId={props.testId !== undefined ? `${props.testId}-item-${String(index)}` : undefined}
      >
        {props.renderItem(entry.item, entry.itemIndex)}
      </ListRow>
    );
  };

  const refreshBar =
    props.onRefresh !== undefined ? (
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          paddingBlock: tokens.spacing["2"] ?? 8,
          borderWidth: 0,
          borderStyle: "solid",
          borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
          borderBottomColor: schemeTokens.borderSubtle,
        }}
      >
        <PressablePrimitive
          ariaLabel="Refresh list"
          disabled={props.refreshing === true}
          onPress={props.onRefresh}
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1.5"] ?? 6,
            paddingInline: tokens.spacing["3"] ?? 12,
            paddingBlock: tokens.spacing["1"] ?? 4,
            borderRadius: ButtonRadiusResolver.resolveRound(tokens, "sm"),
            backgroundColor: TonalFillResolver.resolve(schemeTokens),
            color: schemeTokens.foreground,
            borderWidth: 0,
          }}
          testId={props.testId !== undefined ? `${props.testId}-refresh` : undefined}
          type="button"
        >
          <Box
            ariaHidden
            as="span"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              animation:
                props.refreshing === true && !reducedMotion
                  ? "vx-spin 1s linear infinite"
                  : undefined,
            }}
          >
            <Icon color={schemeTokens.foregroundMuted} name="arrow-clockwise" size="sm" />
          </Box>
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
              color: schemeTokens.foreground,
              ...UiLabelStyleResolver.resolveButton(config),
            }}
          >
            {props.refreshing === true ? "Refreshing…" : "Refresh"}
          </TextPrimitive>
        </PressablePrimitive>
      </Box>
    ) : null;

  let listContent: ReactElement;

  if (entries.length === 0 && props.emptyState !== undefined) {
    listContent = (
      <Box
        style={{
          padding: tokens.spacing["6"] ?? 24,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
      >
        {props.emptyState}
      </Box>
    );
  } else if (hasSections) {
    const sectionHeaderBg = ListStyleResolver.resolveSectionHeaderBackground(schemeTokens);
    const sectionStarts = ListController.resolveSectionStarts(sections);
    listContent = (
      <Box
        ariaLabel={props.ariaLabel}
        ariaMultiSelectable={selectionMode === "multiple" ? true : undefined}
        role={isSelectable ? "listbox" : "list"}
        style={{ display: "flex", flexDirection: "column", width: "100%" }}
        testId={props.testId !== undefined ? `${props.testId}-list` : undefined}
      >
        {sections.map((section, sectionIndex) => (
          <Box
            ariaLabelledBy={isSelectable ? `${sectionHeaderId}-${String(sectionIndex)}` : undefined}
            key={section.id}
            role={isSelectable ? "group" : undefined}
            style={{ display: "flex", flexDirection: "column" }}
          >
            <Box
              id={isSelectable ? `${sectionHeaderId}-${String(sectionIndex)}` : undefined}
              role={isSelectable ? "presentation" : undefined}
              style={{
                position: "sticky",
                top: 0,
                zIndex: 1,
                display: "flex",
                paddingInline: tokens.spacing["4"] ?? 16,
                paddingBlock: tokens.spacing["2"] ?? 8,
                backgroundColor: sectionHeaderBg,
                borderWidth: 0,
                borderStyle: "solid",
                borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
                borderBottomColor: schemeTokens.borderSubtle,
              }}
              testId={
                props.testId !== undefined ? `${props.testId}-section-${section.id}` : undefined
              }
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                  color: schemeTokens.foregroundMuted,
                  ...UiLabelStyleResolver.resolveOverline(config),
                }}
              >
                {section.title}
              </TextPrimitive>
            </Box>
            {section.items.map((_item, itemIndex) =>
              renderRow(
                (sectionStarts[sectionIndex] ?? 0) + itemIndex,
                itemIndex < section.items.length - 1,
              ),
            )}
          </Box>
        ))}
      </Box>
    );
  } else {
    const lastIndex = entries.length - 1;
    const renderedIndices = isWindowed
      ? ViewportWindowController.resolveRenderedIndices(
          state.virtualWindow,
          isSelectable || hasBeenEntered ? tabStopIndex : -1,
        )
      : entries.keys();
    const rows: ReactNode[] = [];
    let nextIndex = 0;
    const addSpaceBefore = (index: number, key: string): void => {
      if (index > nextIndex) {
        rows.push(
          <Box
            ariaHidden
            key={key}
            style={ListStyleResolver.resolveSpaceStyle(
              (index - nextIndex) * itemHeight,
              isHorizontal,
            )}
          />,
        );
      }
    };
    for (const index of renderedIndices) {
      addSpaceBefore(index, nextIndex === 0 ? "space-start" : "space-between");
      rows.push(renderRow(index, index < lastIndex));
      nextIndex = index + 1;
    }
    addSpaceBefore(entries.length, "space-end");

    listContent = (
      <Box
        ariaLabel={props.ariaLabel}
        ariaMultiSelectable={selectionMode === "multiple" ? true : undefined}
        ariaOrientation={isSelectable && isHorizontal ? "horizontal" : undefined}
        role={isSelectable ? "listbox" : "list"}
        style={
          isHorizontal
            ? { display: "flex", flexDirection: "row", height: "100%" }
            : { display: "flex", flexDirection: "column", width: "100%" }
        }
        testId={props.testId !== undefined ? `${props.testId}-list` : undefined}
      >
        {rows}
      </Box>
    );
  }

  const pullHeader =
    canPullToRefresh && pullToRefresh.pullDistance > 0 ? (
      <Box
        ariaLive="polite"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: tokens.spacing["1.5"] ?? 6,
          height: Math.min(56, pullToRefresh.pullDistance),
          overflow: "hidden",
        }}
        testId={props.testId !== undefined ? `${props.testId}-pull-indicator` : undefined}
      >
        <Box
          ariaHidden
          as="span"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `rotate(${String(Math.round(pullToRefresh.progress * 180))}deg)`,
          }}
        >
          <Icon
            color={
              pullToRefresh.isReady ? schemeTokens.ramps.brand.step9 : schemeTokens.foregroundMuted
            }
            name={pullToRefresh.isReady ? "arrow-clockwise" : "chevron-down"}
            size="sm"
          />
        </Box>
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize: tokens.typography.xs.fontSize,
            lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
            color: schemeTokens.foregroundMuted,
          }}
        >
          {pullToRefresh.isReady ? "Release to refresh" : "Pull to refresh"}
        </TextPrimitive>
      </Box>
    ) : null;

  const scrollContainer = (
    <ScrollViewPrimitive
      horizontal={isHorizontal}
      id={props.id}
      onScroll={handleScroll}
      ref={assignScrollRef}
      style={scrollStyle}
      tabIndex={isSelectable && entries.length > 0 ? -1 : undefined}
      testId={isInset ? undefined : props.testId}
    >
      <Box
        onPointerCancel={canPullToRefresh ? pullToRefresh.handlers.onPointerCancel : undefined}
        onPointerDown={canPullToRefresh ? pullToRefresh.handlers.onPointerDown : undefined}
        onPointerMove={canPullToRefresh ? pullToRefresh.handlers.onPointerMove : undefined}
        onPointerUp={canPullToRefresh ? pullToRefresh.handlers.onPointerUp : undefined}
        style={{ width: "100%", height: isHorizontal ? "100%" : undefined }}
        swipeDirections={canPullToRefresh ? pullToRefresh.swipeDirections : undefined}
      >
        {pullHeader}
        {refreshBar}
        {listContent}
      </Box>
    </ScrollViewPrimitive>
  );

  if (isInset) {
    return (
      <SurfaceFrame
        emphasis="soft"
        padding={0}
        radius={tokens.radii.lg}
        style={{ overflow: "hidden", marginInline: tokens.spacing["3"] ?? 12 }}
        testID={props.testId}
        tier="raised"
        tone="neutral"
      >
        {scrollContainer}
      </SurfaceFrame>
    );
  }

  return scrollContainer;
}
