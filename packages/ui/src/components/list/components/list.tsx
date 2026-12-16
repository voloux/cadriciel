import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createVirtualWindow } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  ScrollViewPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import { usePullToRefresh } from "../../../hooks/use-pull-to-refresh.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ListProps } from "../types/list-props.js";

interface ListScrollMetrics {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly contentWidth: number;
  readonly contentHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

function readClientWidth(node: unknown): number | null {
  if (
    typeof node === "object" &&
    node !== null &&
    "clientWidth" in node &&
    typeof node.clientWidth === "number" &&
    node.clientWidth > 0
  ) {
    return node.clientWidth;
  }
  return null;
}

export function List<T = unknown>(props: ListProps<T>): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [scrollOffset, setScrollOffset] = useState(0);
  const [measuredViewportWidth, setMeasuredViewportWidth] = useState<number | null>(null);
  const scrollOffsetRef = useRef(0);
  const scrollElementRef = useRef<unknown>(null);
  const endReachedFiredRef = useRef(false);

  const items = props.items ?? [];
  const sections = props.sections;
  const itemHeight = props.itemHeight ?? 48;
  const viewportHeight = props.viewportHeight ?? 320;
  const overscan = props.overscan ?? 3;
  const isHorizontal = props.horizontal === true;
  const isInset = props.inset === true;
  const endReachedThreshold = props.endReachedThreshold ?? 48;

  const { onEndReached, onRefresh, ref: forwardedRef } = props;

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

  // A horizontal list windows along its width, which `viewportHeight` says nothing about:
  // measure the scroller so the window covers what is actually on screen.
  useEffect(() => {
    if (!isHorizontal) {
      return undefined;
    }
    const node = scrollElementRef.current;
    const measure = (): void => {
      const width = readClientWidth(node);
      if (width !== null) {
        setMeasuredViewportWidth(width);
      }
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
  }, [isHorizontal]);

  const windowViewportSize = isHorizontal
    ? (measuredViewportWidth ?? viewportHeight)
    : viewportHeight;

  const virtualWindow = useMemo(
    () =>
      createVirtualWindow({
        totalCount: items.length,
        itemHeight,
        viewportHeight: windowViewportSize,
        scrollTop: scrollOffset,
        overscan,
      }),
    [items.length, itemHeight, windowViewportSize, scrollOffset, overscan],
  );

  const canPullToRefresh = onRefresh !== undefined && !isHorizontal;
  const pullToRefresh = usePullToRefresh({
    enabled: canPullToRefresh,
    refreshing: props.refreshing,
    isAtTop: () => scrollOffsetRef.current <= 0,
    onRefresh,
  });

  const handleScroll = useCallback(
    (metrics: ListScrollMetrics): void => {
      // `offsetX` counts down from zero in RTL; the window and end detection need distance.
      const nextOffset = isHorizontal ? Math.abs(metrics.offsetX) : metrics.offsetY;
      scrollOffsetRef.current = nextOffset;
      setScrollOffset(nextOffset);
      if (isHorizontal && metrics.viewportWidth > 0) {
        setMeasuredViewportWidth(metrics.viewportWidth);
      }

      if (onEndReached !== undefined) {
        const contentSize = isHorizontal ? metrics.contentWidth : metrics.contentHeight;
        const viewSize = isHorizontal ? metrics.viewportWidth : metrics.viewportHeight;
        const remaining = contentSize - (nextOffset + viewSize);
        if (remaining <= endReachedThreshold) {
          if (!endReachedFiredRef.current) {
            endReachedFiredRef.current = true;
            onEndReached();
          }
        } else {
          endReachedFiredRef.current = false;
        }
      }
    },
    [isHorizontal, onEndReached, endReachedThreshold],
  );

  const scrollStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      position: "relative",
      height: isHorizontal ? props.viewportHeight : viewportHeight,
      width: "100%",
      overflowY: isHorizontal ? "hidden" : "auto",
      overflowX: isHorizontal ? "auto" : "hidden",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isHorizontal, viewportHeight, props.viewportHeight, props.style]);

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
          borderBottomWidth: 1,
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
            backgroundColor: schemeTokens.ramps.neutral.step3,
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
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${tokens.typography.xs.lineHeight}px`,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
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
    listContent = (
      <Box
        ariaLabel={props.ariaLabel}
        role="list"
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
                backgroundColor: formatColorWithAlpha(
                  parseColorToOklch(schemeTokens.ramps.neutral.step2),
                  0.85,
                ),
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                borderWidth: 0,
                borderStyle: "solid",
                borderBottomWidth: 1,
                borderBottomColor: schemeTokens.borderSubtle,
              }}
              testId={
                props.testId !== undefined ? `${props.testId}-section-${section.id}` : undefined
              }
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${tokens.typography.xs.lineHeight}px`,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
                props.getItemKey !== undefined
                  ? props.getItemKey(item, idx)
                  : `${section.id}-${String(idx)}`;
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
                    borderBottomWidth: idx < section.items.length - 1 ? 1 : 0,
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
    for (const slot of virtualWindow.items) {
      const item = items[slot.index];
      if (item === undefined) {
        continue;
      }
      const itemKey =
        props.getItemKey !== undefined ? props.getItemKey(item, slot.index) : `item-${slot.index}`;
      renderedItems.push(
        <Box
          ariaPosInSet={slot.index + 1}
          ariaSetSize={items.length}
          key={itemKey}
          role="listitem"
          style={
            isHorizontal
              ? {
                  position: "absolute",
                  top: 0,
                  insetInlineStart: slot.offsetTop,
                  width: slot.size,
                  height: "100%",
                  boxSizing: "border-box",
                }
              : {
                  position: "absolute",
                  top: slot.offsetTop,
                  insetInline: 0,
                  height: slot.size,
                  borderWidth: 0,
                  borderStyle: "solid",
                  borderBottomWidth: slot.index < items.length - 1 ? 1 : 0,
                  borderBottomColor: schemeTokens.borderSubtle,
                  boxSizing: "border-box",
                }
          }
          testId={props.testId !== undefined ? `${props.testId}-item-${slot.index}` : undefined}
        >
          {props.renderItem(item, slot.index)}
        </Box>,
      );
    }

    listContent = (
      <Box
        ariaLabel={props.ariaLabel}
        role="list"
        style={
          isHorizontal
            ? { position: "relative", width: virtualWindow.totalHeight, height: "100%" }
            : { position: "relative", height: virtualWindow.totalHeight, width: "100%" }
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
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
