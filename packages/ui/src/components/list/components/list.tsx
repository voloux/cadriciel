import { useCallback, useMemo, useRef, useState } from "react";

import { createVirtualWindow } from "@voloux/core";
import { useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  ScrollViewPrimitive,
  StructuralIcon,
  TextPrimitive,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { ListProps } from "../types/list-props.js";

interface ListScrollMetrics {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly contentWidth: number;
  readonly contentHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

export function List<T = unknown>(props: ListProps<T>): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [scrollOffset, setScrollOffset] = useState(0);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const endReachedFiredRef = useRef(false);

  const items = props.items ?? [];
  const sections = props.sections;
  const itemHeight = props.itemHeight ?? 48;
  const viewportHeight = props.viewportHeight ?? 320;
  const overscan = props.overscan ?? 3;
  const isHorizontal = props.horizontal === true;
  const isInset = props.inset === true;
  const endReachedThreshold = props.endReachedThreshold ?? 48;

  const virtualWindow = useMemo(
    () =>
      createVirtualWindow({
        totalCount: items.length,
        itemHeight,
        viewportHeight,
        scrollTop: scrollOffset,
        overscan,
      }),
    [items.length, itemHeight, viewportHeight, scrollOffset, overscan],
  );

  const { onEndReached } = props;

  const handleScroll = useCallback(
    (metrics: ListScrollMetrics): void => {
      const nextOffset = isHorizontal ? metrics.offsetX : metrics.offsetY;
      setScrollOffset(nextOffset);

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
      height: isHorizontal ? undefined : viewportHeight,
      width: "100%",
      overflowY: isHorizontal ? "hidden" : "auto",
      overflowX: isHorizontal ? "auto" : "hidden",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isHorizontal, viewportHeight, props.style]);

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
            <StructuralIcon color={schemeTokens.foregroundMuted} name="refresh" size={14} />
          </Box>
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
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
                backgroundColor: schemeTokens.ramps.neutral.step2,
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
                  fontFamily: config.typography.fontFamily.sans.join(", "),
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
              const isRowHovered = hoveredKey === itemKey;
              const isRowPressed = pressedKey === itemKey;
              let rowBg: string | undefined;
              if (isRowPressed) {
                rowBg = schemeTokens.ramps.neutral.step3;
              } else if (isRowHovered) {
                rowBg = schemeTokens.ramps.neutral.step2;
              }
              return (
                <Box
                  key={itemKey}
                  onPointerDown={() => {
                    setPressedKey(itemKey);
                  }}
                  onPointerEnter={() => {
                    setHoveredKey(itemKey);
                  }}
                  onPointerLeave={() => {
                    setHoveredKey((prev) => (prev === itemKey ? null : prev));
                    setPressedKey((prev) => (prev === itemKey ? null : prev));
                  }}
                  onPointerUp={() => {
                    setPressedKey((prev) => (prev === itemKey ? null : prev));
                  }}
                  role="listitem"
                  style={{
                    minHeight: itemHeight,
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: rowBg,
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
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
      const isRowHovered = hoveredKey === itemKey;
      const isRowPressed = pressedKey === itemKey;
      let rowBg: string | undefined;
      if (isRowPressed) {
        rowBg = schemeTokens.ramps.neutral.step3;
      } else if (isRowHovered) {
        rowBg = schemeTokens.ramps.neutral.step2;
      }
      renderedItems.push(
        <Box
          key={itemKey}
          onPointerDown={() => {
            setPressedKey(itemKey);
          }}
          onPointerEnter={() => {
            setHoveredKey(itemKey);
          }}
          onPointerLeave={() => {
            setHoveredKey((prev) => (prev === itemKey ? null : prev));
            setPressedKey((prev) => (prev === itemKey ? null : prev));
          }}
          onPointerUp={() => {
            setPressedKey((prev) => (prev === itemKey ? null : prev));
          }}
          role="listitem"
          style={
            isHorizontal
              ? {
                  position: "absolute",
                  top: 0,
                  left: slot.offsetTop,
                  width: slot.size,
                  height: "100%",
                  backgroundColor: rowBg,
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  boxSizing: "border-box",
                }
              : {
                  position: "absolute",
                  top: slot.offsetTop,
                  left: 0,
                  right: 0,
                  height: slot.size,
                  backgroundColor: rowBg,
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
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

  const scrollContainer = (
    <ScrollViewPrimitive
      horizontal={isHorizontal}
      id={props.id}
      onScroll={handleScroll}
      ref={props.ref}
      style={scrollStyle}
      testId={isInset ? undefined : props.testId}
    >
      {refreshBar}
      {listContent}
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
