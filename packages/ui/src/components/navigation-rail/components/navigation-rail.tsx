import { useCallback, useMemo, useRef, useState } from "react";

import { createRovingFocusController } from "@voloux/core";
import { useHaptics, useReducedMotion, useSlidingIndicator } from "@voloux/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { renderIconSlot } from "../../../utils/render-icon-slot.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { NavigationRailProps } from "../types/navigation-rail-props.js";

interface RailKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

type VerticalKey = "ArrowUp" | "ArrowDown" | "Home" | "End";

function isVerticalKey(key: string): key is VerticalKey {
  return key === "ArrowUp" || key === "ArrowDown" || key === "Home" || key === "End";
}

function focusNode(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

function formatBadge(badge: number | string | undefined): string | null {
  if (badge === undefined) {
    return null;
  }
  if (typeof badge === "number") {
    if (badge <= 0) {
      return null;
    }
    return badge > 99 ? "99+" : String(badge);
  }
  return badge.length > 0 ? badge : null;
}

export function NavigationRail(props: NavigationRailProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";
  const [pressedId, setPressedId] = useState<string | null>(null);

  const itemRefs = useRef<unknown[]>([]);
  const listRef = useRef<unknown>(null);
  const [activePillEl, setActivePillEl] = useState<unknown>(null);

  const isExpanded = props.expanded === true;
  const tone = props.tone ?? "brand";

  const disabledIndices = useMemo(() => {
    const indices: number[] = [];
    for (let i = 0; i < props.items.length; i += 1) {
      const item = props.items[i];
      if (item?.disabled === true) {
        indices.push(i);
      }
    }
    return indices;
  }, [props.items]);

  const activeIndex = useMemo(
    () => props.items.findIndex((item) => item.id === props.activeId),
    [props.items, props.activeId],
  );

  const indicator = useSlidingIndicator({
    containerRef: listRef,
    activeElement: activeIndex >= 0 ? activePillEl : null,
    orientation: "vertical",
    reducedMotion: isMotionReduced,
  });

  const { activeId, items, onSelect } = props;

  const handleSelect = useCallback(
    (itemId: string, disabled: boolean | undefined): void => {
      if (disabled === true) {
        return;
      }
      haptics.trigger("selection");
      onSelect(itemId);
    },
    [haptics, onSelect],
  );

  const handleKeyDown = useCallback(
    (currentIndex: number, event: RailKeyEvent): void => {
      if (!isVerticalKey(event.key)) {
        return;
      }
      const controller = createRovingFocusController({
        count: items.length,
        orientation: "vertical",
        wrap: true,
        initialIndex: currentIndex,
        disabledIndices,
      });
      const nextIndex = controller.move(event.key);
      if (nextIndex >= 0 && nextIndex !== currentIndex) {
        event.preventDefault();
        const nextItem = items[nextIndex];
        if (nextItem !== undefined && nextItem.disabled !== true) {
          handleSelect(nextItem.id, nextItem.disabled);
          focusNode(itemRefs.current[nextIndex]);
        }
      }
    },
    [items, disabledIndices, handleSelect],
  );

  const containerStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      width: isExpanded ? 220 : 76,
      height: "100%",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      transition: !isMotionReduced
        ? "width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
        : undefined,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isExpanded, isMotionReduced, props.style]);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Navigation rail"}
      as="nav"
      id={props.id}
      ref={props.ref}
      style={containerStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis="soft"
        padding={tokens.spacing["2"] ?? 8}
        radius={tokens.radii.none}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: isExpanded ? "stretch" : "center",
          justifyContent: "space-between",
          height: "100%",
          width: "100%",
          gap: tokens.spacing["3"] ?? 12,
          borderInlineEndWidth: 1,
          borderInlineEndStyle: "solid",
          borderInlineEndColor: schemeTokens.borderSubtle,
          boxSizing: "border-box",
        }}
        tier="raised"
        tone="neutral"
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: isExpanded ? "stretch" : "center",
            gap: tokens.spacing["3"] ?? 12,
            width: "100%",
          }}
        >
          {props.headerSlot !== undefined ? (
            <Box
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: isExpanded ? "flex-start" : "center",
                paddingBlock: tokens.spacing["1"] ?? 4,
              }}
              testId={props.testId !== undefined ? `${props.testId}-header` : undefined}
            >
              {props.headerSlot}
            </Box>
          ) : null}

          <Box
            as="ul"
            ref={listRef}
            style={{
              position: "relative",
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              alignItems: isExpanded ? "stretch" : "center",
              gap: tokens.spacing["1.5"] ?? 6,
              width: "100%",
            }}
          >
            {indicator.ready && indicator.rect !== null && activeIndex >= 0 ? (
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  borderRadius: isExpanded ? tokens.radii.lg : tokens.radii.full,
                  backgroundColor: schemeTokens.ramps[tone].step3,
                  pointerEvents: "none",
                  zIndex: 0,
                  transform: indicator.indicatorStyle.transform,
                  width: indicator.rect.width,
                  height: indicator.rect.height,
                  transition: indicator.indicatorStyle.transition,
                }}
                testId={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
              />
            ) : null}
            {items.map((item, idx) => {
              const isActive = item.id === activeId;
              const isDisabled = item.disabled === true;
              const isTabTarget = activeIndex >= 0 ? isActive : idx === 0;
              const badgeText = formatBadge(item.badge);
              const iconNode =
                isActive && item.activeIcon !== undefined ? item.activeIcon : item.icon;
              const foreground = isActive
                ? schemeTokens.ramps[tone].step11
                : schemeTokens.foregroundMuted;

              return (
                <Box
                  as="li"
                  key={item.id}
                  style={{
                    position: "relative",
                    zIndex: 1,
                    width: "100%",
                    display: "flex",
                    justifyContent: isExpanded ? "flex-start" : "center",
                  }}
                >
                  <PressablePrimitive
                    ariaCurrent={isActive ? "page" : undefined}
                    ariaLabel={item.label}
                    disabled={isDisabled}
                    href={item.href}
                    onKeyDown={(event) => {
                      handleKeyDown(idx, event);
                    }}
                    onPress={() => {
                      handleSelect(item.id, item.disabled);
                    }}
                    onPressIn={() => {
                      if (!isDisabled) {
                        setPressedId(item.id);
                      }
                    }}
                    onPressOut={() => {
                      setPressedId((prev) => (prev === item.id ? null : prev));
                    }}
                    ref={(node) => {
                      itemRefs.current[idx] = node;
                      if (isExpanded && isActive && node !== null) {
                        setActivePillEl(node);
                      }
                    }}
                    style={{
                      position: "relative",
                      display: "flex",
                      flexDirection: isExpanded ? "row" : "column",
                      alignItems: "center",
                      justifyContent: isExpanded ? "flex-start" : "center",
                      gap: isExpanded ? (tokens.spacing["3"] ?? 12) : (tokens.spacing["1"] ?? 4),
                      width: "100%",
                      minHeight: isExpanded ? tokens.controlHeights.md : 56,
                      paddingInline: isExpanded
                        ? (tokens.spacing["3"] ?? 12)
                        : (tokens.spacing["1.5"] ?? 6),
                      paddingBlock: tokens.spacing["1.5"] ?? 6,
                      borderRadius: tokens.radii.lg,
                      borderWidth: 0,
                      backgroundColor:
                        isExpanded && isActive && !indicator.ready
                          ? schemeTokens.ramps[tone].step3
                          : "transparent",
                      color: foreground,
                      opacity: isDisabled ? 0.5 : 1,
                      boxSizing: "border-box",
                      transform:
                        pressedId === item.id && !isMotionReduced ? "scale(0.97)" : "scale(1)",
                      transition: !isMotionReduced
                        ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                    }}
                    tabIndex={isTabTarget ? 0 : -1}
                    testId={
                      props.testId !== undefined ? `${props.testId}-item-${item.id}` : undefined
                    }
                    type={item.href === undefined ? "button" : undefined}
                  >
                    <Box
                      ref={(node) => {
                        if (!isExpanded && isActive && node !== null) {
                          setActivePillEl(node);
                        }
                      }}
                      style={{
                        position: "relative",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        minWidth: isExpanded ? 24 : 48,
                        height: 32,
                        borderRadius: tokens.radii.full,
                        backgroundColor:
                          !isExpanded && isActive && !indicator.ready
                            ? schemeTokens.ramps[tone].step3
                            : "transparent",
                        transition: !isMotionReduced
                          ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), min-width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                          : undefined,
                      }}
                      testId={
                        props.testId !== undefined && isActive
                          ? `${props.testId}-pill-${item.id}`
                          : undefined
                      }
                    >
                      {renderIconSlot(iconNode, { size: 20, color: foreground })}
                    </Box>

                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: config.typography.fontFamily.sans.join(", "),
                        fontSize: isExpanded
                          ? tokens.typography.sm.fontSize
                          : tokens.typography.xs.fontSize,
                        lineHeight: isExpanded
                          ? `${tokens.typography.sm.lineHeight}px`
                          : `${tokens.typography.xs.lineHeight}px`,
                        fontWeight: resolveFontWeight(
                          isActive
                            ? config.typography.weights.semibold
                            : config.typography.weights.medium,
                        ),
                        color: foreground,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        flex: isExpanded ? 1 : undefined,
                        opacity: 1,
                        transition: !isMotionReduced
                          ? "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
                          : undefined,
                      }}
                    >
                      {item.label}
                    </TextPrimitive>

                    {badgeText !== null ? (
                      <Box
                        style={{
                          minWidth: 18,
                          height: 18,
                          paddingInline: 5,
                          borderRadius: tokens.radii.full,
                          backgroundColor: schemeTokens.ramps[tone].step9,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          boxSizing: "border-box",
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-badge-${item.id}`
                            : undefined
                        }
                      >
                        <TextPrimitive
                          as="span"
                          style={{
                            fontFamily: config.typography.fontFamily.sans.join(", "),
                            fontSize: 10,
                            lineHeight: "12px",
                            fontWeight: resolveFontWeight(config.typography.weights.semibold),
                            color: schemeTokens.ramps[tone].onSolid,
                          }}
                        >
                          {badgeText}
                        </TextPrimitive>
                      </Box>
                    ) : null}
                  </PressablePrimitive>
                </Box>
              );
            })}
          </Box>
        </Box>

        {props.footerSlot !== undefined ? (
          <Box
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: isExpanded ? "flex-start" : "center",
              paddingBlock: tokens.spacing["1"] ?? 4,
              width: "100%",
            }}
            testId={props.testId !== undefined ? `${props.testId}-footer` : undefined}
          >
            {props.footerSlot}
          </Box>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
