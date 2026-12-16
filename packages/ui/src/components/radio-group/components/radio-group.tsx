import { useCallback, useId, useMemo, useRef, useState } from "react";

import { createRovingFocusController } from "@voloux/ui/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { RadioGroupOption } from "../types/radio-group-option.js";
import type { RadioGroupProps } from "../types/radio-group-props.js";

interface RadioKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

type RovingKey = "ArrowRight" | "ArrowLeft" | "ArrowDown" | "ArrowUp" | "Home" | "End";

function isRovingKey(key: string): key is RovingKey {
  return (
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "ArrowDown" ||
    key === "ArrowUp" ||
    key === "Home" ||
    key === "End"
  );
}

interface RadioOptionItemProps {
  readonly option: RadioGroupOption;
  readonly isSelected: boolean;
  readonly isItemDisabled: boolean;
  readonly isTabTarget: boolean;
  readonly isHovered: boolean;
  readonly isPressed: boolean;
  readonly isFocused: boolean;
  readonly variant: "list" | "card";
  readonly tone: SemanticTone;
  readonly itemTestId: string | undefined;
  readonly reducedMotion: boolean;
  readonly focusRingShadow: string;
  readonly onBlur: () => void;
  readonly onFocus: () => void;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onKeyDown: (event: RadioKeyEvent) => void;
  readonly onPress: () => void;
  readonly onPressIn: () => void;
  readonly onPressOut: () => void;
  readonly setItemRef: (node: unknown) => void;
}

function RadioOptionItem(itemProps: RadioOptionItemProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const {
    option,
    isSelected,
    isItemDisabled,
    isTabTarget,
    isHovered,
    isPressed,
    isFocused,
    variant,
    tone,
    itemTestId,
    reducedMotion,
    focusRingShadow,
    onBlur,
    onFocus,
    onHoverIn,
    onHoverOut,
    onKeyDown,
    onPress,
    onPressIn,
    onPressOut,
    setItemRef,
  } = itemProps;

  const pressMotion = usePressMotion({
    pressed: isPressed,
    hovered: isHovered,
    disabled: isItemDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: variant === "card" ? 1 : 0,
    reducedMotion,
  });

  let itemSurfaceState: SurfaceInteractionState = "rest";
  if (isItemDisabled) {
    itemSurfaceState = "disabled";
  } else if (isPressed) {
    itemSurfaceState = "press";
  } else if (isSelected) {
    itemSurfaceState = "selected";
  } else if (isHovered) {
    itemSurfaceState = "hover";
  }

  const cardPadding = tokens.spacing["3"] ?? 12;

  const radioDot = (
    <MotionView
      opacity={variant === "card" ? 1 : pressMotion.opacity}
      scale={variant === "card" ? 1 : pressMotion.scale}
      style={{
        display: "inline-flex",
        flexShrink: 0,
        marginTop: option.description !== undefined ? 2 : 0,
      }}
      tier="micro"
    >
      <SurfaceFrame
        as="span"
        emphasis={isSelected ? "solid" : "outline"}
        focused={variant !== "card" && isFocused}
        radius={tokens.radii.full}
        state={itemSurfaceState}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 20,
          height: 20,
          boxSizing: "border-box",
          borderColor: isSelected ? undefined : schemeTokens.ramps.neutral.step7,
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        suppressTransform
        tier={isSelected ? "raised" : "recessed"}
        tone={isSelected ? tone : "neutral"}
      >
        <MotionView
          opacity={isSelected ? 1 : 0}
          scale={isSelected ? 1 : 0}
          style={{
            width: 8,
            height: 8,
            borderRadius: tokens.radii.full,
            backgroundColor: schemeTokens.ramps[tone].onSolid,
          }}
          tier="micro"
        />
      </SurfaceFrame>
    </MotionView>
  );

  const labelContent = (
    <Box
      as="span"
      style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["0.5"] ?? 2 }}
    >
      <TextPrimitive
        as="span"
        style={{
          fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
          fontSize: tokens.typography.md.fontSize,
          lineHeight: `${tokens.typography.md.lineHeight}px`,
          fontWeight: resolveFontWeight(config.typography.weights.medium),
          color: schemeTokens.foreground,
        }}
      >
        {option.label}
      </TextPrimitive>
      {option.description !== undefined ? (
        <TextPrimitive
          as="span"
          style={{
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            color: schemeTokens.foregroundMuted,
          }}
        >
          {option.description}
        </TextPrimitive>
      ) : null}
    </Box>
  );

  const pressable = (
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
        display: "inline-flex",
        flexDirection: "row",
        alignItems: option.description !== undefined ? "flex-start" : "center",
        gap: tokens.spacing["2.5"] ?? 10,
        padding: variant === "card" ? cardPadding : 0,
        margin: 0,
        borderWidth: 0,
        borderRadius: variant === "card" ? tokens.radii.md : tokens.radii.sm,
        backgroundColor: "transparent",
        boxShadow: isFocused && variant !== "card" ? focusRingShadow : undefined,
        outline: "none",
        textAlign: "start",
        cursor: isItemDisabled ? "not-allowed" : "pointer",
        opacity: isItemDisabled ? 0.55 : 1,
        width: variant === "card" ? "100%" : undefined,
        boxSizing: "border-box",
      }}
      suppressDefaultFocusRing
      tabIndex={isTabTarget ? 0 : -1}
      testId={itemTestId}
      type="button"
    >
      {radioDot}
      {labelContent}
    </PressablePrimitive>
  );

  if (variant === "card") {
    return (
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        tier="micro"
        translateY={pressMotion.translateY}
      >
        <SurfaceFrame
          emphasis={isSelected ? "soft" : config.defaults.input.emphasis}
          focused={isFocused}
          padding={0}
          radius={tokens.radii.md}
          state={itemSurfaceState}
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          tier="raised"
          tone={isSelected ? tone : "neutral"}
        >
          {pressable}
        </SurfaceFrame>
      </MotionView>
    );
  }

  return pressable;
}

export function RadioGroup(props: RadioGroupProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const labelId = useId();
  const itemRefs = useRef<unknown[]>([]);

  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(
    props.defaultValue,
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pressedIndex, setPressedIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const isControlled = props.value !== undefined;
  const selectedValue = props.value ?? uncontrolledValue;
  const orientation = props.orientation ?? "vertical";
  const variant = props.variant ?? "list";
  const tone = props.tone ?? "brand";
  const isGroupDisabled = props.disabled === true;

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

  const firstEnabledIndex = useMemo(() => {
    for (let i = 0; i < props.options.length; i += 1) {
      if (!disabledIndices.includes(i)) {
        return i;
      }
    }
    return -1;
  }, [props.options.length, disabledIndices]);

  // A disabled (native-disabled) option cannot hold the roving tab stop, or the group is unreachable.
  const activeTabIndex =
    selectedIndex >= 0 && !disabledIndices.includes(selectedIndex)
      ? selectedIndex
      : firstEnabledIndex;
  const isRtl = config.layout.direction === "rtl";

  const { onChange, options } = props;

  const selectOption = useCallback(
    (optionValue: string, optionDisabled: boolean | undefined): void => {
      if (isGroupDisabled || optionDisabled === true) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(optionValue);
      }
      haptics.trigger("selection");
      if (onChange !== undefined) {
        onChange(optionValue);
      }
    },
    [isGroupDisabled, isControlled, haptics, onChange],
  );

  const handleKeyDown = useCallback(
    (currentIndex: number, event: RadioKeyEvent): void => {
      if (isGroupDisabled || !isRovingKey(event.key)) {
        return;
      }
      // APG radiogroup: Down/Right select the next radio and Up/Left the previous one, whatever
      // the visual orientation; Left/Right mirror in RTL.
      let logicalKey: RovingKey = event.key;
      if (event.key === "ArrowRight") {
        logicalKey = isRtl ? "ArrowUp" : "ArrowDown";
      } else if (event.key === "ArrowLeft") {
        logicalKey = isRtl ? "ArrowDown" : "ArrowUp";
      }
      const controller = createRovingFocusController({
        count: options.length,
        orientation: "vertical",
        wrap: true,
        initialIndex: currentIndex,
        disabledIndices,
      });
      const nextIndex = controller.move(logicalKey);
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

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2.5"] ?? 10,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

  return (
    <Box
      ariaLabel={props.ariaLabel}
      ariaLabelledBy={props.label !== undefined ? labelId : undefined}
      id={props.id}
      ref={props.ref}
      role="radiogroup"
      style={wrapperStyle}
      testId={props.testId}
    >
      {props.label !== undefined ? (
        <TextPrimitive
          as="span"
          id={labelId}
          style={{
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            fontWeight: resolveFontWeight(config.typography.weights.semibold),
            color: schemeTokens.foreground,
          }}
        >
          {props.label}
        </TextPrimitive>
      ) : null}

      <Box
        style={{
          display: "flex",
          flexDirection: orientation === "horizontal" ? "row" : "column",
          flexWrap: orientation === "horizontal" ? "wrap" : "nowrap",
          gap: variant === "card" ? (tokens.spacing["2.5"] ?? 10) : (tokens.spacing["2"] ?? 8),
        }}
      >
        {options.map((option, idx) => {
          const isSelected = option.value === selectedValue;
          const isItemDisabled = isGroupDisabled || option.disabled === true;
          const isTabTarget = idx === activeTabIndex;
          const isHovered = hoveredIndex === idx;
          const isPressed = pressedIndex === idx;
          const isFocused = focusedIndex === idx;
          const itemTestId =
            props.testId !== undefined ? `${props.testId}-option-${option.value}` : undefined;

          return (
            <RadioOptionItem
              focusRingShadow={resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)}
              isFocused={isFocused}
              isHovered={isHovered}
              isItemDisabled={isItemDisabled}
              isPressed={isPressed}
              isSelected={isSelected}
              isTabTarget={isTabTarget}
              itemTestId={itemTestId}
              key={option.value}
              onBlur={() => {
                setFocusedIndex((prev) => (prev === idx ? null : prev));
                setPressedIndex((prev) => (prev === idx ? null : prev));
              }}
              onFocus={() => {
                setFocusedIndex(shouldShowFocusRing() ? idx : null);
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
              }}
              tone={tone}
              variant={variant}
            />
          );
        })}
      </Box>
    </Box>
  );
}
