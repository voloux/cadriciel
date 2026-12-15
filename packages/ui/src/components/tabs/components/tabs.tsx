import { useCallback, useId, useMemo, useRef, useState } from "react";

import { createRovingFocusController } from "@voloux/ui/core";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { computeConcentricRadius } from "@voloux/ui/tokens";

import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TabItem } from "../types/tab-item.js";
import type { TabsProps } from "../types/tabs-props.js";

interface TabsKeyEvent {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface TabDragPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
}

interface TabDragSession {
  readonly pointerId: number;
  readonly startIndex: number;
  readonly startCoord: number;
  readonly dragValue: string;
  activated: boolean;
  overIndex: number;
}

function reorderValues(
  values: readonly string[],
  fromIndex: number,
  toIndex: number,
): readonly string[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= values.length ||
    toIndex >= values.length
  ) {
    return values;
  }
  const next = [...values];
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}

function resolveHoveredTabIndex(
  tabNodes: readonly unknown[],
  coord: number,
  isVertical: boolean,
  fallbackIndex: number,
): number {
  for (let i = 0; i < tabNodes.length; i += 1) {
    const node = tabNodes[i];
    if (typeof node !== "object" || node === null || !("getBoundingClientRect" in node)) {
      continue;
    }
    const candidate = node.getBoundingClientRect;
    if (typeof candidate !== "function") {
      continue;
    }
    const rect: unknown = candidate.call(node);
    if (typeof rect !== "object" || rect === null) {
      continue;
    }
    let start: unknown;
    let end: unknown;
    if (isVertical) {
      start = "top" in rect ? rect.top : undefined;
      end = "bottom" in rect ? rect.bottom : undefined;
    } else {
      start = "left" in rect ? rect.left : undefined;
      end = "right" in rect ? rect.right : undefined;
    }
    if (typeof start === "number" && typeof end === "number" && coord >= start && coord <= end) {
      return i;
    }
  }
  return fallbackIndex;
}

type TabsRovingKey = "ArrowRight" | "ArrowLeft" | "ArrowDown" | "ArrowUp" | "Home" | "End";

function isTabsRovingKey(key: string): key is TabsRovingKey {
  return (
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "ArrowDown" ||
    key === "ArrowUp" ||
    key === "Home" ||
    key === "End"
  );
}

export function Tabs(props: TabsProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const generatedId = useId();
  const baseId = props.id ?? generatedId;

  const tabRefs = useRef<unknown[]>([]);
  const tabListRef = useRef<unknown>(null);
  const [activeTabEl, setActiveTabEl] = useState<unknown>(null);
  const [hoveredValue, setHoveredValue] = useState<string | null>(null);
  const [localOrder, setLocalOrder] = useState<readonly string[] | null>(null);
  const [dragVisual, setDragVisual] = useState<{
    readonly draggingValue: string;
    readonly overIndex: number;
  } | null>(null);
  const dragSessionRef = useRef<TabDragSession | null>(null);

  const dragConfig = config.interaction.dragAndDrop;
  const canReorder = props.reorderable === true && dragConfig.enabled;
  const { onChange, onReorder } = props;

  const items: readonly TabItem[] = useMemo(() => {
    if (localOrder === null) {
      return props.items;
    }
    const itemByValue = new Map<string, TabItem>();
    for (const item of props.items) {
      itemByValue.set(item.value, item);
    }
    const next: TabItem[] = [];
    for (const val of localOrder) {
      const found = itemByValue.get(val);
      if (found !== undefined) {
        next.push(found);
        itemByValue.delete(val);
      }
    }
    for (const remaining of itemByValue.values()) {
      next.push(remaining);
    }
    return next;
  }, [localOrder, props.items]);

  const initialDefault = useMemo(() => {
    if (props.defaultValue !== undefined) {
      return props.defaultValue;
    }
    const firstEnabled = items.find((item) => item.disabled !== true);
    return firstEnabled?.value;
  }, [props.defaultValue, items]);

  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(initialDefault);

  const isControlled = props.value !== undefined;
  const activeValue = props.value ?? uncontrolledValue;
  const variant = props.variant ?? config.defaults.tabs.variant;
  const orientation = props.orientation ?? "horizontal";
  const isVertical = orientation === "vertical";
  const isRtl = config.layout.direction === "rtl";
  const tone = props.tone ?? "brand";
  const fullWidth = props.fullWidth === true;

  const firstEnabledIndex = useMemo(
    () => items.findIndex((item) => item.disabled !== true),
    [items],
  );

  const disabledIndices = useMemo(() => {
    const indices: number[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item?.disabled === true) {
        indices.push(i);
      }
    }
    return indices;
  }, [items]);

  const activeIndex = useMemo(() => {
    if (activeValue === undefined) {
      return -1;
    }
    return items.findIndex((item) => item.value === activeValue);
  }, [items, activeValue]);

  const [slideState, setSlideState] = useState<{
    readonly prevIndex: number;
    readonly direction: "left" | "right" | "none";
  }>({ prevIndex: activeIndex, direction: "none" });

  let panelDirection = slideState.direction;
  if (slideState.prevIndex !== activeIndex) {
    if (slideState.prevIndex >= 0 && activeIndex >= 0) {
      panelDirection = activeIndex > slideState.prevIndex ? "left" : "right";
    } else {
      panelDirection = "none";
    }
    setSlideState({ prevIndex: activeIndex, direction: panelDirection });
  }

  const indicator = useSlidingIndicator({
    containerRef: tabListRef,
    activeElement: activeIndex >= 0 ? activeTabEl : null,
    orientation,
    reducedMotion: isMotionReduced,
  });

  const commitOrder = useCallback(
    (fromIndex: number, toIndex: number): void => {
      if (fromIndex === toIndex) {
        return;
      }
      const currentValues = items.map((item) => item.value);
      const nextOrder = reorderValues(currentValues, fromIndex, toIndex);
      setLocalOrder(nextOrder);
      tactile.trigger("snap");
      onReorder?.(nextOrder);
    },
    [items, onReorder, tactile],
  );

  const selectTab = useCallback(
    (nextValue: string, disabled: boolean | undefined): void => {
      if (disabled === true) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      tactile.trigger("selection");
      if (onChange !== undefined) {
        onChange(nextValue);
      }
    },
    [isControlled, onChange, tactile],
  );

  const handleKeyDown = useCallback(
    (currentIndex: number, event: TabsKeyEvent): void => {
      if (!isTabsRovingKey(event.key)) {
        return;
      }
      if (event.altKey === true && canReorder) {
        let delta = 0;
        if (!isVertical) {
          if (event.key === "ArrowLeft") {
            delta = isRtl ? 1 : -1;
          } else if (event.key === "ArrowRight") {
            delta = isRtl ? -1 : 1;
          }
        } else if (event.key === "ArrowUp") {
          delta = -1;
        } else if (event.key === "ArrowDown") {
          delta = 1;
        }
        const targetIndex = currentIndex + delta;
        if (delta !== 0 && targetIndex >= 0 && targetIndex < items.length) {
          event.preventDefault();
          event.stopPropagation();
          commitOrder(currentIndex, targetIndex);
          focusDomElement(tabRefs.current[targetIndex]);
          return;
        }
      }
      const controller = createRovingFocusController({
        count: items.length,
        orientation,
        wrap: true,
        initialIndex: currentIndex,
        disabledIndices,
      });
      let mappedKey: TabsRovingKey = event.key;
      if (orientation === "horizontal" && isRtl) {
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
          selectTab(nextItem.value, nextItem.disabled);
          focusDomElement(tabRefs.current[nextIndex]);
        }
      }
    },
    [canReorder, commitOrder, disabledIndices, isRtl, isVertical, items, orientation, selectTab],
  );

  const handleTabDragPointerDown = useCallback(
    (index: number, value: string, event: TabDragPointerEvent): void => {
      if (!canReorder) {
        return;
      }
      const pointerId = event.pointerId ?? 0;
      dragSessionRef.current = {
        pointerId,
        startIndex: index,
        startCoord: isVertical ? event.clientY : event.clientX,
        dragValue: value,
        activated: false,
        overIndex: index,
      };
    },
    [canReorder, isVertical],
  );

  const handleTabDragPointerMove = useCallback(
    (event: TabDragPointerEvent): void => {
      const session = dragSessionRef.current;
      const pointerId = event.pointerId ?? 0;
      if (!canReorder || session === null || session.pointerId !== pointerId) {
        return;
      }
      const coord = isVertical ? event.clientY : event.clientX;
      if (!session.activated) {
        if (Math.abs(coord - session.startCoord) < dragConfig.activationDistancePx) {
          return;
        }
        session.activated = true;
        safeSetPointerCapture(event.currentTarget, pointerId);
        tactile.trigger("dragStart");
        setDragVisual({ draggingValue: session.dragValue, overIndex: session.overIndex });
      }
      const nextOver = resolveHoveredTabIndex(
        tabRefs.current,
        coord,
        isVertical,
        session.overIndex,
      );
      if (nextOver !== session.overIndex) {
        session.overIndex = nextOver;
        tactile.trigger("dragMove");
        setDragVisual({ draggingValue: session.dragValue, overIndex: nextOver });
      }
    },
    [canReorder, dragConfig.activationDistancePx, isVertical, tactile],
  );

  const handleTabDragPointerEnd = useCallback(
    (event: TabDragPointerEvent, commit: boolean): void => {
      const session = dragSessionRef.current;
      const pointerId = event.pointerId ?? 0;
      if (session === null || session.pointerId !== pointerId) {
        return;
      }
      dragSessionRef.current = null;
      if (session.activated) {
        safeReleasePointerCapture(event.currentTarget, pointerId);
        setDragVisual(null);
        if (commit && session.overIndex !== session.startIndex) {
          commitOrder(session.startIndex, session.overIndex);
        }
      }
    },
    [commitOrder],
  );

  const panelSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: props.swipeable === true && !isVertical && items.length > 1,
    allowPositive: true,
    allowNegative: true,
    onSwipeCommit: (dir) => {
      if (activeIndex < 0) {
        return;
      }
      const controller = createRovingFocusController({
        count: items.length,
        orientation: "horizontal",
        wrap: false,
        initialIndex: activeIndex,
        disabledIndices,
      });
      const nextIdx = controller.move(dir === -1 ? "ArrowRight" : "ArrowLeft");
      const nextItem = items[nextIdx];
      if (nextIdx >= 0 && nextIdx !== activeIndex && nextItem !== undefined) {
        selectTab(nextItem.value, nextItem.disabled);
      }
    },
  });

  const containerStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: isVertical ? "row" : "column",
      gap: tokens.spacing["3"] ?? 12,
      width: fullWidth ? "100%" : undefined,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isVertical, fullWidth, tokens.spacing, props.style]);

  const segmentedPadding = tokens.spacing["1"] ?? 4;
  const segmentedRadius = computeConcentricRadius(
    tokens.radii.lg,
    segmentedPadding,
    config.geometry.concentricRadius,
  );
  const segmentedTabMinHeight = Math.max(28, tokens.controlHeights.md - segmentedPadding * 2);

  const tabButtons = items.map((item, idx) => {
    const isSelected = idx === activeIndex;
    const isDisabled = item.disabled === true;
    const isHovered = hoveredValue === item.value && !isDisabled;
    const isTabTarget = activeIndex >= 0 ? isSelected : idx === firstEnabledIndex;
    const tabId = `${baseId}-tab-${item.value}`;
    const panelId = `${baseId}-panel-${item.value}`;

    let backgroundColor = "transparent";
    let textColor = schemeTokens.foregroundMuted;
    let borderBottomColor = "transparent";
    let borderInlineEndColor = "transparent";
    let radius: number;

    if (variant === "underline") {
      radius = tokens.radii.sm;
      if (isSelected) {
        textColor = schemeTokens.ramps[tone].step11;
        if (!indicator.ready) {
          if (isVertical) {
            borderInlineEndColor = schemeTokens.ramps[tone].step9;
          } else {
            borderBottomColor = schemeTokens.ramps[tone].step9;
          }
        }
      } else if (isHovered) {
        textColor = schemeTokens.foreground;
        backgroundColor = schemeTokens.ramps.neutral.step2;
      }
    } else if (variant === "pill") {
      radius = tokens.radii.full;
      if (isSelected) {
        if (!indicator.ready) {
          backgroundColor = schemeTokens.ramps[tone].step3;
        }
        textColor = schemeTokens.ramps[tone].step11;
      } else if (isHovered) {
        textColor = schemeTokens.foreground;
        backgroundColor = schemeTokens.ramps.neutral.step3;
      }
    } else if (variant === "segmented") {
      radius = segmentedRadius;
      if (isSelected) {
        if (!indicator.ready) {
          backgroundColor = schemeTokens.ramps[tone].step9;
        }
        textColor = schemeTokens.ramps[tone].onSolid;
      } else if (isHovered) {
        textColor = schemeTokens.foreground;
        backgroundColor = schemeTokens.ramps.neutral.step3;
      }
    } else {
      radius = tokens.radii.full;
      if (isSelected) {
        if (!indicator.ready) {
          backgroundColor = schemeTokens.ramps[tone].step3;
        }
        textColor = schemeTokens.ramps[tone].step11;
      } else if (isHovered) {
        textColor = schemeTokens.foreground;
        backgroundColor = schemeTokens.ramps.neutral.step3;
      }
    }

    let badgeBg = schemeTokens.ramps.neutral.step3;
    let badgeColor = textColor;
    if (isSelected) {
      if (variant === "segmented") {
        badgeBg = "rgba(255, 255, 255, 0.2)";
        badgeColor = schemeTokens.ramps[tone].onSolid;
      } else {
        badgeBg = schemeTokens.ramps[tone].step4;
        badgeColor = schemeTokens.ramps[tone].step11;
      }
    }

    const isDraggingThis = dragVisual?.draggingValue === item.value;
    const isDropTarget = dragVisual?.overIndex === idx && !isDraggingThis;
    let dropPreviewStyle: PrimitiveStyle = {};
    if (isDropTarget) {
      if (dragConfig.dropPreviewStyle === "line") {
        dropPreviewStyle = isVertical
          ? {
              borderTopWidth: 2,
              borderTopStyle: "solid",
              borderTopColor: schemeTokens.ramps[tone].step9,
            }
          : {
              borderInlineStartWidth: 2,
              borderInlineStartStyle: "solid",
              borderInlineStartColor: schemeTokens.ramps[tone].step9,
            };
      } else if (dragConfig.dropPreviewStyle === "slot") {
        dropPreviewStyle = {
          outline: `1px dashed ${schemeTokens.ramps[tone].step9}`,
          borderRadius: tokens.radii.md,
        };
      } else {
        dropPreviewStyle = {
          backgroundColor: schemeTokens.ramps[tone].step2,
          borderRadius: tokens.radii.md,
        };
      }
    }

    const buttonEl = (
      <PressablePrimitive
        ariaControls={item.content !== undefined ? panelId : undefined}
        ariaSelected={isSelected}
        disabled={isDisabled}
        id={tabId}
        key={canReorder ? undefined : item.value}
        onHoverIn={() => {
          if (!isDisabled) {
            setHoveredValue(item.value);
          }
        }}
        onHoverOut={() => {
          setHoveredValue((prev) => (prev === item.value ? null : prev));
        }}
        onKeyDown={(event) => {
          handleKeyDown(idx, event);
        }}
        onPress={() => {
          selectTab(item.value, item.disabled);
        }}
        ref={(node) => {
          tabRefs.current[idx] = node;
          if (isSelected && node !== null) {
            setActiveTabEl(node);
          }
        }}
        role="tab"
        style={{
          position: "relative",
          zIndex: 1,
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: isVertical ? "flex-start" : "center",
          gap: tokens.spacing["1.5"] ?? 6,
          flex: fullWidth && !isVertical ? 1 : undefined,
          minHeight: variant === "segmented" ? segmentedTabMinHeight : tokens.controlHeights.sm,
          paddingInline: tokens.spacing["3"] ?? 12,
          paddingBlock:
            variant === "segmented" ? (tokens.spacing["1"] ?? 4) : (tokens.spacing["1.5"] ?? 6),
          borderWidth: 0,
          borderStyle: variant === "underline" ? "solid" : undefined,
          borderBottomWidth: variant === "underline" && !isVertical ? 2 : 0,
          borderBottomColor: variant === "underline" && !isVertical ? borderBottomColor : undefined,
          borderInlineEndWidth: variant === "underline" && isVertical ? 2 : 0,
          borderInlineEndColor:
            variant === "underline" && isVertical ? borderInlineEndColor : undefined,
          borderRadius: variant === "underline" ? tokens.radii.none : radius,
          backgroundColor,
          color: textColor,
          opacity: (() => {
            if (isDisabled) {
              return 0.5;
            }
            if (isDraggingThis && dragConfig.dropPreviewStyle === "ghost") {
              return 0.45;
            }
            return 1;
          })(),
          whiteSpace: "nowrap",
          boxSizing: "border-box",
          transition: !isMotionReduced
            ? "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
            : undefined,
        }}
        tabIndex={isTabTarget ? 0 : -1}
        testId={props.testId !== undefined ? `${props.testId}-tab-${item.value}` : undefined}
        type="button"
      >
        {item.icon !== undefined ? (
          <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
            {item.icon}
          </TextPrimitive>
        ) : null}

        <TextPrimitive
          as="span"
          style={{
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            fontWeight: resolveFontWeight(
              isSelected ? config.typography.weights.semibold : config.typography.weights.medium,
            ),
            color: textColor,
          }}
        >
          {item.label}
        </TextPrimitive>

        {item.badge !== undefined ? (
          <TextPrimitive
            as="span"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 18,
              height: 18,
              paddingInline: 5,
              borderRadius: tokens.radii.full,
              backgroundColor: badgeBg,
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: 1,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              fontVariantNumeric: "tabular-nums",
              color: badgeColor,
              boxSizing: "border-box",
            }}
          >
            {String(item.badge)}
          </TextPrimitive>
        ) : null}
      </PressablePrimitive>
    );

    if (!canReorder) {
      return buttonEl;
    }

    return (
      <Box
        key={item.value}
        onLostPointerCapture={(event) => {
          handleTabDragPointerEnd(event, false);
        }}
        onPointerCancel={(event) => {
          handleTabDragPointerEnd(event, false);
        }}
        onPointerDown={(event) => {
          handleTabDragPointerDown(idx, item.value, event);
        }}
        onPointerMove={handleTabDragPointerMove}
        onPointerUp={(event) => {
          handleTabDragPointerEnd(event, true);
        }}
        style={{
          display: "inline-flex",
          flex: fullWidth && !isVertical ? 1 : undefined,
          cursor: isDraggingThis ? "grabbing" : "grab",
          touchAction: "none",
          ...dropPreviewStyle,
        }}
      >
        {buttonEl}
      </Box>
    );
  });

  const indicatorRadius = variant === "segmented" ? segmentedRadius : tokens.radii.full;
  const indicatorEmphasis = variant === "segmented" ? "solid" : "soft";

  let indicatorElement: ReactElement | null = null;
  if (indicator.ready && indicator.rect !== null && activeIndex >= 0) {
    if (variant === "underline") {
      indicatorElement = (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            pointerEvents: "none",
            zIndex: 0,
            backgroundColor: "transparent",
            transform: indicator.indicatorStyle.transform,
            width: indicator.rect.width,
            height: indicator.rect.height,
            transition: indicator.indicatorStyle.transition,
          }}
          testId={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
        >
          <Box
            ariaHidden
            style={{
              position: "absolute",
              ...(isVertical
                ? { top: 0, bottom: 0, insetInlineEnd: 0, width: 2 }
                : { left: 0, right: 0, bottom: 0, height: 2 }),
              backgroundColor: schemeTokens.ramps[tone].step9,
              borderRadius: tokens.radii.full,
            }}
          />
        </Box>
      );
    } else {
      indicatorElement = (
        <SurfaceFrame
          emphasis={indicatorEmphasis}
          radius={indicatorRadius}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            boxSizing: "border-box",
            pointerEvents: "none",
            zIndex: 0,
            transform: indicator.indicatorStyle.transform,
            width: indicator.rect.width,
            height: indicator.rect.height,
            transition: indicator.indicatorStyle.transition,
          }}
          suppressTransform
          testID={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
          tier="raised"
          tone={tone}
        />
      );
    }
  }

  const tabListInner = (
    <Box
      ariaLabel={props.ariaLabel ?? "Tabs"}
      ariaOrientation={orientation}
      ref={tabListRef}
      role="tablist"
      style={{
        position: "relative",
        display: "flex",
        flexDirection: isVertical ? "column" : "row",
        alignItems: isVertical ? "stretch" : "center",
        gap: tokens.spacing["1"] ?? 4,
        borderWidth: 0,
        borderStyle: variant === "underline" ? "solid" : undefined,
        borderBottomWidth: variant === "underline" && !isVertical ? 1 : 0,
        borderBottomColor:
          variant === "underline" && !isVertical ? schemeTokens.borderSubtle : undefined,
        borderInlineEndWidth: variant === "underline" && isVertical ? 1 : 0,
        borderInlineEndColor:
          variant === "underline" && isVertical ? schemeTokens.borderSubtle : undefined,
        overflowX: isVertical ? undefined : "auto",
        width: fullWidth && !isVertical ? "100%" : undefined,
      }}
      testId={props.testId !== undefined ? `${props.testId}-tablist` : undefined}
    >
      {indicatorElement}
      {tabButtons}
    </Box>
  );

  let tabListElement: ReactElement = tabListInner;
  if (variant === "segmented") {
    tabListElement = (
      <SurfaceFrame
        emphasis="soft"
        padding={tokens.spacing["1"] ?? 4}
        radius={tokens.radii.lg}
        tier="recessed"
        tone="neutral"
      >
        {tabListInner}
      </SurfaceFrame>
    );
  } else if (variant === "glass") {
    tabListElement = (
      <SurfaceFrame
        emphasis="glass"
        padding={tokens.spacing["1"] ?? 4}
        radius={tokens.radii.full}
        tier="floating"
        tone="neutral"
      >
        {tabListInner}
      </SurfaceFrame>
    );
  }

  const activeItem = activeIndex >= 0 ? items[activeIndex] : undefined;

  let panelAnimation: string | undefined;
  if (!isMotionReduced) {
    if (panelDirection === "left") {
      panelAnimation =
        "vx-slide-left var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    } else if (panelDirection === "right") {
      panelAnimation =
        "vx-slide-right var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    } else {
      panelAnimation = "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
    }
  }

  return (
    <Box id={props.id} ref={props.ref} style={containerStyle} testId={props.testId}>
      {tabListElement}

      {activeItem !== undefined && activeItem.content !== undefined ? (
        <Box
          ariaLabelledBy={`${baseId}-tab-${activeItem.value}`}
          id={`${baseId}-panel-${activeItem.value}`}
          key={activeItem.value}
          onLostPointerCapture={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onLostPointerCapture({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          onPointerCancel={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onPointerCancel({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          onPointerDown={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onPointerDown({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          onPointerMove={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onPointerMove({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          onPointerUp={
            props.swipeable === true
              ? (event) => {
                  panelSwipe.handlers.onPointerUp({
                    pointerId: event.pointerId ?? 0,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    currentTarget: event.currentTarget,
                  });
                }
              : undefined
          }
          role="tabpanel"
          style={{
            flex: 1,
            animation: panelAnimation,
            transform:
              panelSwipe.offsetPx !== 0
                ? `translate3d(${String(panelSwipe.offsetPx)}px, 0, 0)`
                : undefined,
            transition:
              panelSwipe.isSwiping || isMotionReduced
                ? "none"
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          tabIndex={0}
          testId={
            props.testId !== undefined ? `${props.testId}-panel-${activeItem.value}` : undefined
          }
        >
          {activeItem.content}
        </Box>
      ) : null}
    </Box>
  );
}
