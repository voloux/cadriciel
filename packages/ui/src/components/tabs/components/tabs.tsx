import { useCallback, useId, useMemo, useRef, useState } from "react";

import { createRovingFocusController } from "@voloux/core";
import { useHaptics, useReducedMotion, useSlidingIndicator } from "@voloux/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { TabsProps } from "../types/tabs-props.js";

interface TabsKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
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

function focusNode(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

export function Tabs(props: TabsProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const generatedId = useId();
  const baseId = props.id ?? generatedId;

  const tabRefs = useRef<unknown[]>([]);
  const tabListRef = useRef<unknown>(null);
  const [activeTabEl, setActiveTabEl] = useState<unknown>(null);

  const initialDefault = useMemo(() => {
    if (props.defaultValue !== undefined) {
      return props.defaultValue;
    }
    const firstEnabled = props.items.find((item) => item.disabled !== true);
    return firstEnabled?.value;
  }, [props.defaultValue, props.items]);

  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(initialDefault);

  const isControlled = props.value !== undefined;
  const activeValue = props.value ?? uncontrolledValue;
  const variant = props.variant ?? "underline";
  const orientation = props.orientation ?? "horizontal";
  const isVertical = orientation === "vertical";
  const tone = props.tone ?? "brand";
  const fullWidth = props.fullWidth === true;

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

  const activeIndex = useMemo(() => {
    if (activeValue === undefined) {
      return -1;
    }
    return props.items.findIndex((item) => item.value === activeValue);
  }, [props.items, activeValue]);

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

  const { items, onChange } = props;

  const selectTab = useCallback(
    (nextValue: string, disabled: boolean | undefined): void => {
      if (disabled === true) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      haptics.trigger("selection");
      if (onChange !== undefined) {
        onChange(nextValue);
      }
    },
    [isControlled, haptics, onChange],
  );

  const handleKeyDown = useCallback(
    (currentIndex: number, event: TabsKeyEvent): void => {
      if (!isTabsRovingKey(event.key)) {
        return;
      }
      const controller = createRovingFocusController({
        count: items.length,
        orientation,
        wrap: true,
        initialIndex: currentIndex,
        disabledIndices,
      });
      const nextIndex = controller.move(event.key);
      if (nextIndex >= 0 && nextIndex !== currentIndex) {
        event.preventDefault();
        const nextItem = items[nextIndex];
        if (nextItem !== undefined && nextItem.disabled !== true) {
          selectTab(nextItem.value, nextItem.disabled);
          focusNode(tabRefs.current[nextIndex]);
        }
      }
    },
    [items, orientation, disabledIndices, selectTab],
  );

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

  const tabButtons = items.map((item, idx) => {
    const isSelected = idx === activeIndex;
    const isDisabled = item.disabled === true;
    const isTabTarget = activeIndex >= 0 ? isSelected : idx === 0;
    const tabId = `${baseId}-tab-${item.value}`;
    const panelId = `${baseId}-panel-${item.value}`;

    let backgroundColor = "transparent";
    let textColor = schemeTokens.foregroundMuted;
    let borderBottomColor = "transparent";
    let borderInlineEndColor = "transparent";
    let radius: number;

    if (variant === "underline") {
      radius = tokens.radii.none;
      if (isSelected) {
        textColor = schemeTokens.ramps[tone].step11;
        if (!indicator.ready) {
          if (isVertical) {
            borderInlineEndColor = schemeTokens.ramps[tone].step9;
          } else {
            borderBottomColor = schemeTokens.ramps[tone].step9;
          }
        }
      }
    } else if (variant === "pill") {
      radius = tokens.radii.full;
      if (isSelected) {
        if (!indicator.ready) {
          backgroundColor = schemeTokens.ramps[tone].step3;
        }
        textColor = schemeTokens.ramps[tone].step11;
      }
    } else if (variant === "segmented") {
      radius = tokens.radii.md;
      if (isSelected) {
        if (!indicator.ready) {
          backgroundColor = schemeTokens.ramps[tone].step9;
        }
        textColor = schemeTokens.ramps[tone].onSolid;
      }
    } else {
      radius = tokens.radii.full;
      if (isSelected) {
        if (!indicator.ready) {
          backgroundColor = schemeTokens.ramps[tone].step3;
        }
        textColor = schemeTokens.ramps[tone].step11;
      }
    }

    return (
      <PressablePrimitive
        ariaControls={item.content !== undefined ? panelId : undefined}
        ariaSelected={isSelected}
        disabled={isDisabled}
        id={tabId}
        key={item.value}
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
          minHeight: tokens.controlHeights.sm,
          paddingInline: tokens.spacing["3"] ?? 12,
          paddingBlock: tokens.spacing["1.5"] ?? 6,
          borderWidth: 0,
          borderStyle: variant === "underline" ? "solid" : undefined,
          borderBottomWidth: variant === "underline" && !isVertical ? 2 : 0,
          borderBottomColor: variant === "underline" && !isVertical ? borderBottomColor : undefined,
          borderInlineEndWidth: variant === "underline" && isVertical ? 2 : 0,
          borderInlineEndColor:
            variant === "underline" && isVertical ? borderInlineEndColor : undefined,
          borderRadius: radius,
          backgroundColor,
          color: textColor,
          opacity: isDisabled ? 0.5 : 1,
          whiteSpace: "nowrap",
          transition: !isMotionReduced
            ? "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
            : undefined,
        }}
        tabIndex={isTabTarget ? 0 : -1}
        testId={props.testId !== undefined ? `${props.testId}-tab-${item.value}` : undefined}
        type="button"
      >
        {item.icon !== undefined ? (
          <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
            {item.icon}
          </Box>
        ) : null}

        <TextPrimitive
          as="span"
          style={{
            fontFamily: config.typography.fontFamily.sans.join(", "),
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
              fontFamily: config.typography.fontFamily.sans.join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${tokens.typography.xs.lineHeight}px`,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
              color: textColor,
              opacity: 0.85,
            }}
          >
            {String(item.badge)}
          </TextPrimitive>
        ) : null}
      </PressablePrimitive>
    );
  });

  const assignTabListRef = useCallback(
    (node: unknown): void => {
      tabListRef.current = node;
      if (typeof node === "object" && node !== null && "setAttribute" in node) {
        const candidate = node.setAttribute;
        if (typeof candidate === "function") {
          candidate.call(node, "aria-orientation", orientation);
        }
      }
    },
    [orientation],
  );

  let indicatorRadius = tokens.radii.full;
  let indicatorBackground = schemeTokens.ramps[tone].step3;
  if (variant === "segmented") {
    indicatorRadius = tokens.radii.md;
    indicatorBackground = schemeTokens.ramps[tone].step9;
  }

  const tabListInner = (
    <Box
      ariaLabel={props.ariaLabel}
      ref={assignTabListRef}
      role="tablist"
      style={{
        position: "relative",
        display: "flex",
        flexDirection: isVertical ? "column" : "row",
        alignItems: isVertical ? "stretch" : "center",
        gap: variant === "underline" ? (tokens.spacing["1"] ?? 4) : (tokens.spacing["1"] ?? 4),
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
      {indicator.ready && indicator.rect !== null && activeIndex >= 0 ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            pointerEvents: "none",
            zIndex: 0,
            borderRadius: variant === "underline" ? undefined : indicatorRadius,
            backgroundColor: variant === "underline" ? "transparent" : indicatorBackground,
            transform: indicator.indicatorStyle.transform,
            width: indicator.rect.width,
            height: indicator.rect.height,
            transition: indicator.indicatorStyle.transition,
          }}
          testId={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
        >
          {variant === "underline" ? (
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
          ) : null}
        </Box>
      ) : null}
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
          role="tabpanel"
          style={{ flex: 1, animation: panelAnimation }}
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
