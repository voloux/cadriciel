import { useCallback, useMemo, useRef, useState } from "react";

import { createRovingFocusController } from "@voloux/core";
import { useHaptics, useReducedMotion, useSlidingIndicator } from "@voloux/motion";
import { Box, PressablePrimitive, SafeAreaPrimitive, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { renderIconSlot } from "../../../utils/render-icon-slot.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { BottomTabBarProps } from "../types/bottom-tab-bar-props.js";

const BOTTOM_SAFE_EDGES: ReadonlyArray<"bottom" | "left" | "right"> = ["bottom", "left", "right"];

interface TabKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

type HorizontalKey = "ArrowLeft" | "ArrowRight" | "Home" | "End";

function isHorizontalKey(key: string): key is HorizontalKey {
  return key === "ArrowLeft" || key === "ArrowRight" || key === "Home" || key === "End";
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

export function BottomTabBar(props: BottomTabBarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const tabRefs = useRef<unknown[]>([]);
  const tabListRef = useRef<unknown>(null);
  const [activeTabEl, setActiveTabEl] = useState<unknown>(null);

  const isFloating = props.floating === true;
  const showLabels = props.showLabels ?? true;
  const useSafeArea = props.safeArea ?? config.layout.safeArea === "auto";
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
    containerRef: tabListRef,
    activeElement: activeIndex >= 0 ? activeTabEl : null,
    orientation: "horizontal",
    reducedMotion: isMotionReduced,
  });

  const { activeId, items, onReselect, onSelect } = props;

  const handleTabPress = useCallback(
    (itemId: string, disabled: boolean | undefined): void => {
      if (disabled === true) {
        return;
      }
      if (itemId === activeId) {
        haptics.trigger("impactLight");
        if (onReselect !== undefined) {
          onReselect(itemId);
        }
        return;
      }
      haptics.trigger("selection");
      onSelect(itemId);
    },
    [activeId, haptics, onReselect, onSelect],
  );

  const isRtl = config.layout.direction === "rtl";

  const handleKeyDown = useCallback(
    (currentIndex: number, event: TabKeyEvent): void => {
      if (!isHorizontalKey(event.key)) {
        return;
      }
      const controller = createRovingFocusController({
        count: items.length,
        orientation: "horizontal",
        wrap: true,
        initialIndex: currentIndex,
        disabledIndices,
      });
      let mappedKey: HorizontalKey = event.key;
      if (isRtl) {
        if (event.key === "ArrowLeft") {
          mappedKey = "ArrowRight";
        } else if (event.key === "ArrowRight") {
          mappedKey = "ArrowLeft";
        }
      }
      const nextIndex = controller.move(mappedKey);
      if (nextIndex >= 0 && nextIndex !== currentIndex) {
        event.preventDefault();
        const nextItem = items[nextIndex];
        if (nextItem !== undefined && nextItem.disabled !== true) {
          haptics.trigger("selection");
          onSelect(nextItem.id);
          focusNode(tabRefs.current[nextIndex]);
        }
      }
    },
    [items, disabledIndices, haptics, onSelect, isRtl],
  );

  const navStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      width: "100%",
      display: "flex",
      justifyContent: "center",
      paddingInline: isFloating ? (tokens.spacing["4"] ?? 16) : 0,
      paddingBottom: isFloating ? (tokens.spacing["3"] ?? 12) : 0,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isFloating, tokens.spacing, props.style]);

  const tabListContent = (
    <SurfaceFrame
      emphasis={isFloating ? "glass" : "soft"}
      padding={isFloating ? (tokens.spacing["1.5"] ?? 6) : (tokens.spacing["2"] ?? 8)}
      radius={isFloating ? tokens.radii.full : tokens.radii.none}
      style={{
        width: isFloating ? "auto" : "100%",
        maxWidth: isFloating ? 480 : undefined,
        borderTopWidth: isFloating ? undefined : 1,
        borderTopStyle: isFloating ? undefined : "solid",
        borderTopColor: isFloating ? undefined : schemeTokens.borderSubtle,
        boxSizing: "border-box",
      }}
      testID={props.testId !== undefined ? `${props.testId}-surface` : undefined}
      tier={isFloating ? "floating" : "raised"}
      tone="neutral"
    >
      <Box
        ref={tabListRef}
        role="tablist"
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-around",
          gap: tokens.spacing["1"] ?? 4,
          width: "100%",
        }}
        testId={props.testId !== undefined ? `${props.testId}-tablist` : undefined}
      >
        {indicator.ready && indicator.rect !== null && activeIndex >= 0 ? (
          <Box
            ariaHidden
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              borderRadius: isFloating ? tokens.radii.full : tokens.radii.md,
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
          const itemColor = isActive
            ? schemeTokens.ramps[tone].step11
            : schemeTokens.foregroundMuted;
          const iconNode = isActive && item.activeIcon !== undefined ? item.activeIcon : item.icon;

          return (
            <PressablePrimitive
              ariaLabel={item.ariaLabel ?? item.label}
              ariaSelected={isActive}
              disabled={isDisabled}
              key={item.id}
              onKeyDown={(event) => {
                handleKeyDown(idx, event);
              }}
              onPress={() => {
                handleTabPress(item.id, item.disabled);
              }}
              ref={(node) => {
                tabRefs.current[idx] = node;
                if (isActive && node !== null) {
                  setActiveTabEl(node);
                }
              }}
              role="tab"
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: tokens.spacing["0.5"] ?? 2,
                flex: isFloating ? undefined : 1,
                minWidth: isFloating ? 64 : 0,
                minHeight: tokens.controlHeights.lg,
                paddingInline: tokens.spacing["3"] ?? 12,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: isFloating ? tokens.radii.full : tokens.radii.md,
                borderWidth: 0,
                backgroundColor:
                  isActive && !indicator.ready ? schemeTokens.ramps[tone].step3 : "transparent",
                color: itemColor,
                opacity: isDisabled ? 0.5 : 1,
                transition: !isMotionReduced
                  ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
              tabIndex={isTabTarget ? 0 : -1}
              testId={props.testId !== undefined ? `${props.testId}-tab-${item.id}` : undefined}
              type="button"
            >
              <Box
                style={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation:
                    isActive && !isMotionReduced
                      ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                }}
              >
                {renderIconSlot(iconNode, { size: 20, color: itemColor })}
                {badgeText !== null ? (
                  <Box
                    style={{
                      position: "absolute",
                      top: -6,
                      insetInlineEnd: -12,
                      minWidth: 16,
                      height: 16,
                      paddingInline: 4,
                      borderRadius: tokens.radii.full,
                      backgroundColor: schemeTokens.ramps.danger.step9,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxSizing: "border-box",
                      animation: !isMotionReduced
                        ? "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                    }}
                    testId={
                      props.testId !== undefined ? `${props.testId}-badge-${item.id}` : undefined
                    }
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: config.typography.fontFamily.sans.join(", "),
                        fontSize: 10,
                        lineHeight: "12px",
                        fontWeight: resolveFontWeight(config.typography.weights.semibold),
                        color: schemeTokens.ramps.danger.onSolid,
                      }}
                    >
                      {badgeText}
                    </TextPrimitive>
                  </Box>
                ) : null}
              </Box>

              {showLabels ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${tokens.typography.xs.lineHeight}px`,
                    fontWeight: resolveFontWeight(
                      isActive
                        ? config.typography.weights.semibold
                        : config.typography.weights.medium,
                    ),
                    color: itemColor,
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.label}
                </TextPrimitive>
              ) : null}
            </PressablePrimitive>
          );
        })}
      </Box>
    </SurfaceFrame>
  );

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Primary navigation"}
      as="nav"
      id={props.id}
      ref={props.ref}
      style={navStyle}
      testId={props.testId}
    >
      {useSafeArea ? (
        <SafeAreaPrimitive
          edges={BOTTOM_SAFE_EDGES}
          style={{ width: isFloating ? "auto" : "100%" }}
          testId={props.testId !== undefined ? `${props.testId}-safe-area` : undefined}
        >
          {tabListContent}
        </SafeAreaPrimitive>
      ) : (
        tabListContent
      )}
    </Box>
  );
}
