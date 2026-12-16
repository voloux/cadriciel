import { useCallback, useMemo, useRef, useState } from "react";

import { createRovingFocusController } from "@voloux/ui/core";
import {
  MotionView,
  usePressMotion,
  useReducedMotion,
  useSlidingIndicator,
} from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { computeConcentricRadius } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SegmentedControlOption } from "../types/segmented-control-option.js";
import type { SegmentedControlProps } from "../types/segmented-control-props.js";

interface SegmentKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

type SegmentRovingKey = "ArrowRight" | "ArrowLeft" | "ArrowDown" | "ArrowUp" | "Home" | "End";

function isSegmentRovingKey(key: string): key is SegmentRovingKey {
  return (
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "ArrowDown" ||
    key === "ArrowUp" ||
    key === "Home" ||
    key === "End"
  );
}

interface SegmentButtonProps {
  readonly option: SegmentedControlOption;
  readonly isSelected: boolean;
  readonly isItemDisabled: boolean;
  readonly isTabTarget: boolean;
  readonly isHovered: boolean;
  readonly isPressed: boolean;
  readonly isFocused: boolean;
  readonly itemHeight: number;
  readonly innerRadius: number;
  readonly itemBg: string;
  readonly textColor: string;
  readonly focusRingShadow: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onBlur: () => void;
  readonly onFocus: () => void;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onKeyDown: (event: SegmentKeyEvent) => void;
  readonly onPress: () => void;
  readonly onPressIn: () => void;
  readonly onPressOut: () => void;
  readonly setItemRef: (node: unknown) => void;
}

function SegmentButton(btnProps: SegmentButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const {
    option,
    isSelected,
    isItemDisabled,
    isTabTarget,
    isHovered,
    isPressed,
    isFocused,
    itemHeight,
    innerRadius,
    itemBg,
    textColor,
    focusRingShadow,
    fontSize,
    lineHeight,
    reducedMotion,
    testId,
    onBlur,
    onFocus,
    onHoverIn,
    onHoverOut,
    onKeyDown,
    onPress,
    onPressIn,
    onPressOut,
    setItemRef,
  } = btnProps;

  const pressMotion = usePressMotion({
    pressed: isPressed,
    hovered: isHovered,
    disabled: isItemDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  return (
    <PressablePrimitive
      ariaChecked={isSelected}
      disabled={isItemDisabled}
      onBlur={onBlur}
      onFocus={onFocus}
      onHoverIn={onHoverIn}
      onHoverOut={onHoverOut}
      onKeyDown={onKeyDown}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      ref={setItemRef}
      role="radio"
      style={{
        position: "relative",
        zIndex: 1,
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        minHeight: itemHeight,
        paddingInline: tokens.spacing["3"] ?? 12,
        borderWidth: 0,
        borderRadius: innerRadius,
        backgroundColor: itemBg,
        boxShadow: isFocused ? focusRingShadow : undefined,
        outline: "none",
        color: textColor,
        cursor: isItemDisabled ? "not-allowed" : "pointer",
        opacity: isItemDisabled ? 0.5 : 1,
        whiteSpace: "nowrap",
        transition: reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      }}
      tabIndex={isTabTarget ? 0 : -1}
      testId={testId}
      type="button"
    >
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: tokens.spacing["1.5"] ?? 6,
        }}
        tier="micro"
      >
        {option.icon !== undefined ? (
          <Box ariaHidden as="span" style={{ display: "inline-flex", alignItems: "center" }}>
            {option.icon}
          </Box>
        ) : null}
        <TextPrimitive
          as="span"
          style={{
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize,
            lineHeight: `${lineHeight}px`,
            fontWeight: resolveFontWeight(
              isSelected ? config.typography.weights.semibold : config.typography.weights.medium,
            ),
            color: textColor,
          }}
        >
          {option.label}
        </TextPrimitive>
      </MotionView>
    </PressablePrimitive>
  );
}

export function SegmentedControl(props: SegmentedControlProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();

  const itemRefs = useRef<unknown[]>([]);
  const trackRef = useRef<unknown>(null);
  const [activeSegmentEl, setActiveSegmentEl] = useState<unknown>(null);
  const suppressNextPressRef = useRef(false);
  const scrubSessionRef = useRef<{
    readonly pointerId: number;
    readonly startX: number;
    activated: boolean;
    lastIndex: number;
  } | null>(null);

  const initialDefault = useMemo(() => {
    if (props.defaultValue !== undefined) {
      return props.defaultValue;
    }
    const firstEnabled = props.options.find((opt) => opt.disabled !== true);
    return firstEnabled?.value;
  }, [props.defaultValue, props.options]);

  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(initialDefault);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pressedIndex, setPressedIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const isControlled = props.value !== undefined;
  const selectedValue = props.value ?? uncontrolledValue;
  const isGroupDisabled = props.disabled === true;
  const fullWidth = props.fullWidth === true;
  const size = props.size ?? "md";
  const tone = props.tone ?? "brand";

  const disabledIndices = useMemo(() => {
    const indices: number[] = [];
    for (let i = 0; i < props.options.length; i += 1) {
      const opt = props.options[i];
      if (isGroupDisabled || opt?.disabled === true) {
        indices.push(i);
      }
    }
    return indices;
  }, [props.options, isGroupDisabled]);

  const selectedIndex = useMemo(() => {
    if (selectedValue === undefined) {
      return -1;
    }
    return props.options.findIndex((opt) => opt.value === selectedValue);
  }, [props.options, selectedValue]);

  const { onChange, options } = props;

  const selectOption = useCallback(
    (optionValue: string, optionDisabled: boolean | undefined): void => {
      if (isGroupDisabled || optionDisabled === true) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(optionValue);
      }
      tactile.trigger("selection");
      if (onChange !== undefined) {
        onChange(optionValue);
      }
    },
    [isGroupDisabled, isControlled, tactile, onChange],
  );

  const isRtl = config.layout.direction === "rtl";
  const scrubEnabled =
    !isGroupDisabled && options.length > 1 && config.interaction.scrubbing.enabled;

  const handleTrackPointerDown = useCallback(
    (event: { readonly pointerId?: number | undefined; readonly clientX: number }): void => {
      // The click that follows a scrub may never reach a segment (pointer capture, touch drags),
      // so a stale flag must not swallow the next real press.
      suppressNextPressRef.current = false;
      if (!scrubEnabled) {
        return;
      }
      scrubSessionRef.current = {
        pointerId: event.pointerId ?? 1,
        startX: event.clientX,
        activated: false,
        lastIndex: selectedIndex,
      };
    },
    [scrubEnabled, selectedIndex],
  );

  const handleTrackPointerMove = useCallback(
    (event: {
      readonly pointerId?: number | undefined;
      readonly clientX: number;
      readonly currentTarget?:
        | {
            readonly getBoundingClientRect?: () => {
              readonly left: number;
              readonly width: number;
            };
          }
        | undefined;
    }): void => {
      const session = scrubSessionRef.current;
      if (!scrubEnabled || session === null || session.pointerId !== (event.pointerId ?? 1)) {
        return;
      }
      if (!session.activated) {
        if (Math.abs(event.clientX - session.startX) < 4) {
          return;
        }
        session.activated = true;
        safeSetPointerCapture(event.currentTarget, session.pointerId);
      }
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect === undefined || rect.width <= 0 || options.length === 0) {
        return;
      }
      const rawRatio = Math.max(0, Math.min(0.9999, (event.clientX - rect.left) / rect.width));
      const ratio = isRtl ? 1 - rawRatio : rawRatio;
      const targetIndex = Math.min(
        options.length - 1,
        Math.max(0, Math.floor(ratio * options.length)),
      );
      if (targetIndex === session.lastIndex) {
        return;
      }
      const targetOption = options[targetIndex];
      if (targetOption === undefined || targetOption.disabled === true) {
        return;
      }
      session.lastIndex = targetIndex;
      const targetNode = itemRefs.current[targetIndex];
      if (targetNode !== undefined && targetNode !== null) {
        setActiveSegmentEl(targetNode);
      }
      selectOption(targetOption.value, targetOption.disabled);
    },
    [isRtl, options, scrubEnabled, selectOption],
  );

  const handleTrackPointerEnd = useCallback(
    (event: {
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      const session = scrubSessionRef.current;
      if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
        return;
      }
      if (session.activated) {
        safeReleasePointerCapture(event.currentTarget, session.pointerId);
        suppressNextPressRef.current = true;
      }
      scrubSessionRef.current = null;
    },
    [],
  );

  // Roving tab stop: the selected segment, or the first enabled one when nothing usable is selected.
  let tabTargetIndex = -1;
  if (selectedIndex >= 0 && !disabledIndices.includes(selectedIndex)) {
    tabTargetIndex = selectedIndex;
  } else {
    for (let i = 0; i < options.length; i += 1) {
      if (!disabledIndices.includes(i)) {
        tabTargetIndex = i;
        break;
      }
    }
  }

  const handleKeyDown = useCallback(
    (currentIndex: number, event: SegmentKeyEvent): void => {
      suppressNextPressRef.current = false;
      if (isGroupDisabled || !isSegmentRovingKey(event.key)) {
        return;
      }
      // APG radiogroup: Down behaves like "next" and Up like "previous".
      let mappedKey: SegmentRovingKey = event.key;
      if (event.key === "ArrowDown") {
        mappedKey = "ArrowRight";
      } else if (event.key === "ArrowUp") {
        mappedKey = "ArrowLeft";
      } else if (isRtl) {
        if (event.key === "ArrowRight") {
          mappedKey = "ArrowLeft";
        } else if (event.key === "ArrowLeft") {
          mappedKey = "ArrowRight";
        }
      }
      const controller = createRovingFocusController({
        count: options.length,
        orientation: "horizontal",
        wrap: true,
        initialIndex: currentIndex,
        disabledIndices,
      });
      const nextIndex = controller.move(mappedKey);
      if (nextIndex >= 0 && nextIndex !== currentIndex) {
        event.preventDefault();
        const nextOption = options[nextIndex];
        if (nextOption !== undefined) {
          selectOption(nextOption.value, nextOption.disabled);
          focusDomElement(itemRefs.current[nextIndex]);
        }
      }
    },
    [isGroupDisabled, isRtl, options, disabledIndices, selectOption],
  );

  const trackPadding = tokens.spacing["1"] ?? 4;
  const outerRadius = tokens.radii.lg;
  const innerRadius = computeConcentricRadius(
    outerRadius,
    trackPadding,
    config.geometry.concentricRadius,
  );
  const controlHeight = tokens.controlHeights[size];
  const itemHeight = Math.max(24, controlHeight - trackPadding * 2);
  const typo = tokens.typography[size];
  const optionCount = options.length;
  const animateIndicator = config.motion.layoutTransitions && !reducedMotion;

  const indicator = useSlidingIndicator({
    containerRef: trackRef,
    activeElement: selectedIndex >= 0 ? activeSegmentEl : null,
    orientation: "horizontal",
    reducedMotion: !animateIndicator,
  });

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: fullWidth ? "flex" : "inline-flex",
      width: fullWidth ? "100%" : undefined,
      boxSizing: "border-box",
      touchAction: scrubEnabled ? "none" : undefined,
      userSelect: scrubEnabled ? "none" : undefined,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [fullWidth, props.style, scrubEnabled]);

  return (
    <Box
      ariaLabel={props.ariaLabel}
      id={props.id}
      onLostPointerCapture={handleTrackPointerEnd}
      onPointerCancel={handleTrackPointerEnd}
      onPointerDown={handleTrackPointerDown}
      onPointerMove={handleTrackPointerMove}
      onPointerUp={handleTrackPointerEnd}
      ref={props.ref}
      role="radiogroup"
      style={containerStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis="soft"
        padding={trackPadding}
        radius={outerRadius}
        ref={trackRef}
        state={isGroupDisabled ? "disabled" : "rest"}
        style={{
          position: "relative",
          display: "grid",
          gridTemplateColumns:
            optionCount > 0 ? `repeat(${String(optionCount)}, minmax(0, 1fr))` : undefined,
          alignItems: "center",
          minHeight: controlHeight,
          width: fullWidth ? "100%" : undefined,
          boxSizing: "border-box",
        }}
        tier="recessed"
        tone="neutral"
      >
        {selectedIndex >= 0 && optionCount > 0 ? (
          <SurfaceFrame
            as="span"
            emphasis="solid"
            radius={innerRadius}
            state="selected"
            style={
              indicator.ready
                ? {
                    position: "absolute",
                    top: 0,
                    left: 0,
                    ...indicator.indicatorStyle,
                    boxSizing: "border-box",
                    pointerEvents: "none",
                    zIndex: 0,
                  }
                : {
                    position: "absolute",
                    top: trackPadding,
                    bottom: trackPadding,
                    insetInlineStart: `calc(${String(trackPadding)}px + ((100% - ${String(trackPadding * 2)}px) / ${String(optionCount)}) * ${String(selectedIndex)})`,
                    width: `calc((100% - ${String(trackPadding * 2)}px) / ${String(optionCount)})`,
                    boxSizing: "border-box",
                    transition: "none",
                    pointerEvents: "none",
                    zIndex: 0,
                  }
            }
            testID={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
            tier="raised"
            tone={tone}
          />
        ) : null}

        {options.map((option, idx) => {
          const isSelected = idx === selectedIndex;
          const isItemDisabled = isGroupDisabled || option.disabled === true;
          const isTabTarget = idx === tabTargetIndex;
          const isHovered = hoveredIndex === idx;
          const isPressed = pressedIndex === idx;
          const isFocused = focusedIndex === idx;
          let textColor = schemeTokens.foregroundMuted;
          if (isSelected) {
            textColor = schemeTokens.ramps[tone].onSolid;
          } else if (isHovered && !isItemDisabled) {
            textColor = schemeTokens.foreground;
          }
          let itemBg = "transparent";
          if (!isSelected && !isItemDisabled) {
            if (isPressed) {
              itemBg = schemeTokens.ramps.neutral.step4;
            } else if (isHovered) {
              itemBg = schemeTokens.ramps.neutral.step3;
            }
          }

          return (
            <SegmentButton
              focusRingShadow={resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)}
              fontSize={typo.fontSize}
              innerRadius={innerRadius}
              isFocused={isFocused}
              isHovered={isHovered}
              isItemDisabled={isItemDisabled}
              isPressed={isPressed}
              isSelected={isSelected}
              isTabTarget={isTabTarget}
              itemBg={itemBg}
              itemHeight={itemHeight}
              key={option.value}
              lineHeight={typo.lineHeight}
              onBlur={() => {
                setFocusedIndex((prev) => (prev === idx ? null : prev));
                setPressedIndex((prev) => (prev === idx ? null : prev));
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  setFocusedIndex(idx);
                }
              }}
              onHoverIn={() => {
                if (!isItemDisabled) {
                  setHoveredIndex(idx);
                }
              }}
              onHoverOut={() => {
                setHoveredIndex((prev) => (prev === idx ? null : prev));
                setPressedIndex((prev) => (prev === idx ? null : prev));
              }}
              onKeyDown={(event) => {
                handleKeyDown(idx, event);
              }}
              onPress={() => {
                if (suppressNextPressRef.current) {
                  suppressNextPressRef.current = false;
                  return;
                }
                selectOption(option.value, option.disabled);
              }}
              onPressIn={() => {
                if (!isItemDisabled) {
                  setPressedIndex(idx);
                }
              }}
              onPressOut={() => {
                setPressedIndex((prev) => (prev === idx ? null : prev));
              }}
              option={option}
              reducedMotion={reducedMotion}
              setItemRef={(node) => {
                itemRefs.current[idx] = node;
                if (isSelected && node !== null) {
                  setActiveSegmentEl(node);
                }
              }}
              testId={
                props.testId !== undefined ? `${props.testId}-option-${option.value}` : undefined
              }
              textColor={textColor}
            />
          );
        })}
      </SurfaceFrame>
    </Box>
  );
}
