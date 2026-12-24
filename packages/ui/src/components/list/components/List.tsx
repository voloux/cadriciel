import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DevDiagnosticsController, SelectionModel, useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  ScrollViewPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { usePullToRefresh } from "../../../hooks/use-pull-to-refresh/index.js";
import {
  BorderStyleResolver,
  DomInteractionController,
  FontWeightStyleResolver,
} from "../../../shared/index.js";
import { ListController } from "../controllers/list_controller.js";
import { ListStyleResolver } from "../styles/list_style_resolver.js";

import type { ReactElement } from "react";

import type { ListProps } from "../types/list_props.js";
import type { ListScrollMetrics } from "../types/list_scroll_metrics.js";
import type { ListState } from "../types/list_state.js";

export function List<T = unknown>(props: ListProps<T>): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const isRtl = direction === "rtl";

  const scrollElementRef = useRef<unknown>(null);
  const itemRefs = useRef<Map<string, unknown>>(new Map());
  const focusedKeyRef = useRef<string | null>(null);
  const prevItemKeysRef = useRef<readonly string[]>([]);
  const prevRenderItemRef = useRef<unknown>(props.renderItem);
  const renderItemChangesRef = useRef(0);
  const selectionMode = props.selectionMode ?? "none";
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

  const rawItems = props.items;
  const items = rawItems ?? [];
  const sections = props.sections;
  const itemHeight = props.itemHeight ?? 48;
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

  useEffect(() => {
    if (items.length > 50) {
      if (prevRenderItemRef.current !== props.renderItem) {
        renderItemChangesRef.current += 1;
        if (renderItemChangesRef.current >= 2) {
          DevDiagnosticsController.warnUnstableVirtualRenderer("List", "renderItem");
        }
      }
      prevRenderItemRef.current = props.renderItem;
    }
  });

  const itemKeys = useMemo(
    () =>
      (rawItems ?? []).map((item, idx) =>
        getItemKey !== undefined ? getItemKey(item, idx) : `item-${String(idx)}`,
      ),
    [rawItems, getItemKey],
  );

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
    commitSelection(selModel.selectAll(itemKeys));
  }, [activeSelectedKeys, commitSelection, itemKeys, selectionMode]);

  const [state, controller] = useMvcController<ListState, ListController>(
    () =>
      new ListController({
        itemKeys,
        totalCount: items.length,
        itemHeight,
        viewportHeight,
        overscan,
        horizontal: isHorizontal,
      }),
    (ctrl) => {
      ctrl.syncOptions({
        itemKeys,
        totalCount: items.length,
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

  useEffect(() => {
    if (!isHorizontal) {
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
    if (ResizeObserverCtor === undefined || !(node instanceof Element)) {
      return undefined;
    }
    const observer = new ResizeObserverCtor(measure);
    observer.observe(node);
    return (): void => {
      observer.disconnect();
    };
  }, [controller, isHorizontal]);

  useEffect(() => {
    const prevKeys = prevItemKeysRef.current;
    const focusedKey = focusedKeyRef.current;
    if (focusedKey !== null && prevKeys.includes(focusedKey) && !itemKeys.includes(focusedKey)) {
      const prevIdx = prevKeys.indexOf(focusedKey);
      const fallbackIdx = Math.min(prevIdx, itemKeys.length - 1);
      const fallbackKey = fallbackIdx >= 0 ? itemKeys[fallbackIdx] : undefined;
      if (fallbackKey !== undefined) {
        focusedKeyRef.current = fallbackKey;
        DomInteractionController.focusDomElement(itemRefs.current.get(fallbackKey));
      } else {
        focusedKeyRef.current = null;
        DomInteractionController.focusDomElement(scrollElementRef.current);
      }
    }
    prevItemKeysRef.current = itemKeys;
  }, [itemKeys]);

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

  const scrollStyle = useMemo(
    () =>
      ListStyleResolver.resolveScrollStyle({
        isHorizontal,
        viewportHeight,
        explicitViewportHeight: props.viewportHeight,
        style: props.style,
      }),
    [isHorizontal, viewportHeight, props.viewportHeight, props.style],
  );

  const hasSections = sections !== undefined && sections.length > 0;
  const totalCount = hasSections
    ? sections.reduce((sum, section) => sum + section.items.length, 0)
    : items.length;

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
            borderRadius: tokens.radii.full,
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
            <Icon color={schemeTokens.foregroundMuted} name="arrow-clockwise" size={14} />
          </Box>
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
              color: schemeTokens.foreground,
            }}
          >
            {props.refreshing === true ? "Refreshing…" : "Refresh"}
          </TextPrimitive>
        </PressablePrimitive>
      </Box>
    ) : null;

  let listContent: ReactElement;

  if (totalCount === 0 && props.emptyState !== undefined) {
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
    listContent = (
      <Box
        ariaLabel={props.ariaLabel}
        role={selectionMode !== "none" ? "listbox" : "list"}
        style={{ display: "flex", flexDirection: "column", width: "100%" }}
        testId={props.testId !== undefined ? `${props.testId}-list` : undefined}
      >
        {sections.map((section) => (
          <Box key={section.id} style={{ display: "flex", flexDirection: "column" }}>
            <Box
              style={{
                position: "sticky",
                top: 0,
                zIndex: 1,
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
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                }}
              >
                {section.title}
              </TextPrimitive>
            </Box>
            {section.items.map((item, idx) => {
              const itemKey =
                getItemKey !== undefined ? getItemKey(item, idx) : `${section.id}-${String(idx)}`;
              return (
                <Box
                  key={itemKey}
                  role="listitem"
                  style={{
                    minHeight: itemHeight,
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    borderWidth: 0,
                    borderStyle: "solid",
                    borderBottomWidth:
                      idx < section.items.length - 1 ? BorderStyleResolver.resolveWidth(tokens) : 0,
                    borderBottomColor: schemeTokens.borderSubtle,
                    boxSizing: "border-box",
                  }}
                >
                  {props.renderItem(item, idx)}
                </Box>
              );
            })}
          </Box>
        ))}
      </Box>
    );
  } else {
    const renderedItems: ReactElement[] = [];
    for (const slot of state.virtualWindow.items) {
      const item = items[slot.index];
      if (item === undefined) {
        continue;
      }
      const itemKey = itemKeys[slot.index] ?? `item-${String(slot.index)}`;
      const isSelected = selectionMode !== "none" && selectedKeySet.has(itemKey);
      const isActiveItem = state.activeIndex === slot.index;
      let itemTabIndex: number | undefined;
      if (selectionMode !== "none") {
        itemTabIndex = isActiveItem ? 0 : -1;
      }
      renderedItems.push(
        <Box
          ariaPosInSet={slot.index + 1}
          ariaSelected={selectionMode !== "none" ? isSelected : undefined}
          ariaSetSize={items.length}
          key={itemKey}
          onClick={
            selectionMode !== "none"
              ? (event) => {
                  handleSelectItemKey(itemKey, "shiftKey" in event && event.shiftKey === true);
                }
              : undefined
          }
          onFocus={() => {
            focusedKeyRef.current = itemKey;
          }}
          onKeyDown={
            selectionMode !== "none"
              ? (event) => {
                  const isMod = event.metaKey || event.ctrlKey;
                  if (isMod && event.key.toLowerCase() === "a") {
                    event.preventDefault();
                    handleSelectAllItems();
                    return;
                  }
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleSelectItemKey(itemKey, event.shiftKey);
                    return;
                  }
                  let moveKey:
                    | "ArrowDown"
                    | "ArrowUp"
                    | "ArrowLeft"
                    | "ArrowRight"
                    | "Home"
                    | "End"
                    | null = null;
                  if (
                    event.key === "ArrowDown" ||
                    event.key === "ArrowUp" ||
                    event.key === "Home" ||
                    event.key === "End"
                  ) {
                    moveKey = event.key;
                  } else if (
                    isHorizontal &&
                    (event.key === "ArrowLeft" || event.key === "ArrowRight")
                  ) {
                    const isLeft = event.key === "ArrowLeft";
                    moveKey = isLeft === isRtl ? "ArrowRight" : "ArrowLeft";
                  }
                  if (moveKey !== null) {
                    event.preventDefault();
                    const nextIdx = controller.moveFocus(moveKey);
                    const nextKey = itemKeys[nextIdx];
                    if (nextKey !== undefined) {
                      focusedKeyRef.current = nextKey;
                      DomInteractionController.focusDomElement(itemRefs.current.get(nextKey));
                      if (event.shiftKey) {
                        handleSelectItemKey(nextKey, true);
                      }
                    }
                  }
                }
              : undefined
          }
          ref={(node) => {
            if (node === null) {
              itemRefs.current.delete(itemKey);
            } else {
              itemRefs.current.set(itemKey, node);
            }
          }}
          role={selectionMode !== "none" ? "option" : "listitem"}
          style={
            isHorizontal
              ? {
                  position: "absolute",
                  top: 0,
                  insetInlineStart: slot.offsetTop,
                  width: slot.size,
                  height: "100%",
                  boxSizing: "border-box",
                  backgroundColor: isSelected
                    ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
                    : undefined,
                }
              : {
                  position: "absolute",
                  top: slot.offsetTop,
                  insetInline: 0,
                  height: slot.size,
                  borderWidth: 0,
                  borderStyle: "solid",
                  borderBottomWidth:
                    slot.index < items.length - 1 ? BorderStyleResolver.resolveWidth(tokens) : 0,
                  borderBottomColor: schemeTokens.borderSubtle,
                  boxSizing: "border-box",
                  backgroundColor: isSelected
                    ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
                    : undefined,
                }
          }
          tabIndex={itemTabIndex}
          testId={
            props.testId !== undefined ? `${props.testId}-item-${String(slot.index)}` : undefined
          }
        >
          {props.renderItem(item, slot.index)}
        </Box>,
      );
    }

    listContent = (
      <Box
        ariaLabel={props.ariaLabel}
        role={selectionMode !== "none" ? "listbox" : "list"}
        style={
          isHorizontal
            ? { position: "relative", width: state.virtualWindow.totalHeight, height: "100%" }
            : { position: "relative", height: state.virtualWindow.totalHeight, width: "100%" }
        }
        testId={props.testId !== undefined ? `${props.testId}-list` : undefined}
      >
        {renderedItems}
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
            size={14}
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
      testId={isInset ? undefined : props.testId}
    >
      <Box
        onPointerCancel={canPullToRefresh ? pullToRefresh.handlers.onPointerCancel : undefined}
        onPointerDown={canPullToRefresh ? pullToRefresh.handlers.onPointerDown : undefined}
        onPointerMove={canPullToRefresh ? pullToRefresh.handlers.onPointerMove : undefined}
        onPointerUp={canPullToRefresh ? pullToRefresh.handlers.onPointerUp : undefined}
        style={{ width: "100%", height: isHorizontal ? "100%" : undefined }}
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
