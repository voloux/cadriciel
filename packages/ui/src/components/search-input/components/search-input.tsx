import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SearchInputProps } from "../types/search-input-props.js";

function deriveSearchState(
  disabled: boolean,
  invalid: boolean,
  focused: boolean,
  hovered: boolean,
): SurfaceInteractionState {
  if (disabled) {
    return "disabled";
  }
  if (focused) {
    return "focus";
  }
  if (invalid) {
    return "invalid";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

interface SearchSuggestionRowProps {
  readonly query: string;
  readonly index: number;
  readonly isActive: boolean;
  readonly optionId: string;
  readonly testId: string | undefined;
  readonly activeBackground: string;
  readonly foreground: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly borderRadius: number;
  readonly paddingInline: number;
  readonly paddingBlock: number;
  readonly gap: number;
  readonly durationScale: number;
  readonly reducedMotion: boolean;
  readonly onActivate: (index: number) => void;
  readonly onSelect: (query: string) => void;
}

function SearchSuggestionRow(props: SearchSuggestionRowProps): ReactElement {
  const staggerDelay = useStaggerDelay(props.index, {
    stepMs: 30,
    maxMs: 180,
    durationScale: props.durationScale,
    reducedMotion: props.reducedMotion,
  });

  return (
    <Box
      onPointerDown={(event) => {
        event.preventDefault();
      }}
      onPointerEnter={() => {
        props.onActivate(props.index);
      }}
      style={{
        display: "flex",
        width: "100%",
        animation: props.reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter) both",
        animationDelay: staggerDelay,
      }}
    >
      <PressablePrimitive
        ariaSelected={props.isActive}
        id={props.optionId}
        onPress={() => {
          props.onSelect(props.query);
        }}
        role="option"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: props.gap,
          width: "100%",
          borderWidth: 0,
          borderRadius: props.borderRadius,
          paddingInline: props.paddingInline,
          paddingBlock: props.paddingBlock,
          backgroundColor: props.isActive ? props.activeBackground : "transparent",
          color: props.foreground,
          textAlign: "start",
          cursor: "pointer",
          fontFamily: props.fontFamily,
          fontSize: props.fontSize,
          transition: props.reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={props.testId}
        type="button"
      >
        <Icon name="clock" size={14} />
        <TextPrimitive as="span">{props.query}</TextPrimitive>
      </PressablePrimitive>
    </Box>
  );
}

export function SearchInput(props: SearchInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(props.defaultValue ?? "");
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const currentValue = isControlled ? (props.value ?? "") : uncontrolledValue;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  const inputShape = config.defaults.input.shape;
  let inputRadius = tokens.radii.md;
  if (inputShape === "pill") {
    inputRadius = tokens.radii.full;
  } else if (inputShape === "sharp") {
    inputRadius = 0;
  }
  const inputId = props.id ?? formField?.fieldId ?? `vx-search-input-${generatedId}`;
  const listboxId = `${inputId}-recent-list`;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const monoFontFamily = config.typography.fontFamily.mono.join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.4);

  const suggestions = useMemo(() => {
    const source = props.recentQueries ?? [];
    const normalized = currentValue.trim().toLowerCase();
    const seen = new Set<string>();
    const filtered: string[] = [];
    for (const item of source) {
      if (item.length === 0 || seen.has(item)) {
        continue;
      }
      if (normalized.length === 0 || item.toLowerCase().includes(normalized)) {
        seen.add(item);
        filtered.push(item);
      }
    }
    return filtered;
  }, [props.recentQueries, currentValue]);

  const showSuggestions = listOpen && suggestions.length > 0 && !isDisabled;
  const activeOptionId =
    showSuggestions && activeIndex >= 0 && activeIndex < suggestions.length
      ? `${listboxId}-opt-${String(activeIndex)}`
      : undefined;

  const { onChange, onSearch, onClear, onFocus, onBlur, ref: forwardedRef } = props;
  const inputNodeRef = useRef<unknown>(null);
  const assignInputRef = useCallback(
    (node: unknown): void => {
      inputNodeRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const selectQuery = useCallback(
    (nextQuery: string): void => {
      if (!isControlled) {
        setUncontrolledValue(nextQuery);
      }
      if (onChange !== undefined) {
        onChange(nextQuery);
      }
      if (onSearch !== undefined) {
        onSearch(nextQuery);
      }
      setListOpen(false);
      setActiveIndex(-1);
    },
    [isControlled, onChange, onSearch],
  );

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      if (onChange !== undefined) {
        onChange(nextValue);
      }
      setListOpen(true);
      setActiveIndex(-1);
    },
    [isControlled, onChange],
  );

  const handleClear = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    if (!isControlled) {
      setUncontrolledValue("");
    }
    if (onChange !== undefined) {
      onChange("");
    }
    if (onClear !== undefined) {
      onClear();
    }
    setActiveIndex(-1);
    // The clear button unmounts with the value; keep keyboard focus in the field.
    focusDomElement(inputNodeRef.current);
  }, [isDisabled, isControlled, onChange, onClear]);

  const handleFocus = useCallback((): void => {
    setFocused(true);
    if (suggestions.length > 0) {
      setListOpen(true);
    }
    if (onFocus !== undefined) {
      onFocus();
    }
  }, [suggestions.length, onFocus]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    setListOpen(false);
    setActiveIndex(-1);
    if (onBlur !== undefined) {
      onBlur();
    }
  }, [onBlur]);

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly isComposing?: boolean | undefined;
      readonly preventDefault: () => void;
    }): void => {
      // Enter/arrows during an IME composition pick a candidate; they are not a search.
      if (isDisabled || event.isComposing === true) {
        return;
      }
      if (event.key === "ArrowDown") {
        if (suggestions.length > 0) {
          event.preventDefault();
          setListOpen(true);
          setActiveIndex((prev) => (prev + 1 >= suggestions.length ? 0 : prev + 1));
        }
        return;
      }
      if (event.key === "ArrowUp") {
        if (suggestions.length > 0) {
          event.preventDefault();
          setListOpen(true);
          setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
        }
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        const chosen = showSuggestions && activeIndex >= 0 ? suggestions[activeIndex] : undefined;
        if (chosen !== undefined) {
          selectQuery(chosen);
          return;
        }
        setListOpen(false);
        setActiveIndex(-1);
        if (onSearch !== undefined) {
          onSearch(currentValue);
        }
        return;
      }
      if (event.key === "Escape") {
        if (listOpen) {
          event.preventDefault();
          setListOpen(false);
          setActiveIndex(-1);
        } else if (currentValue.length > 0) {
          event.preventDefault();
          handleClear();
        }
      }
    },
    [
      isDisabled,
      suggestions,
      showSuggestions,
      activeIndex,
      selectQuery,
      onSearch,
      currentValue,
      listOpen,
      handleClear,
    ],
  );

  const handlePointerEnter = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
  }, []);

  const surfaceState = deriveSearchState(isDisabled, isInvalid, focused, hovered);
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const showClear = currentValue.length > 0 && !isDisabled;
  const showShortcut = props.showShortcutBadge !== false && !focused && currentValue.length === 0;

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  return (
    <Box
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      <SurfaceFrame
        emphasis={emphasis}
        focused={focused}
        invalid={isInvalid}
        radius={inputRadius}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline: tokens.spacing["3"] ?? 12,
          gap: tokens.spacing["2"] ?? 8,
          width: "100%",
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          animation: shakeAnimation,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            alignItems: "center",
            color: schemeTokens.foregroundMuted,
            flexShrink: 0,
          }}
        >
          <Icon name="search" size={16} />
        </Box>

        <TextInputPrimitive
          ariaActiveDescendant={activeOptionId}
          ariaControls={showSuggestions ? listboxId : undefined}
          ariaDescribedBy={formField?.describedBy}
          ariaExpanded={showSuggestions}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel ?? "Search"}
          disabled={isDisabled}
          id={inputId}
          inputMode="search"
          inputType="search"
          name={props.name}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={props.placeholder ?? "Search..."}
          ref={assignInputRef}
          role="combobox"
          style={{
            flexGrow: 1,
            width: "100%",
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: schemeTokens.foreground,
            fontFamily,
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            padding: 0,
            boxSizing: "border-box",
          }}
          testId={props.testId}
          value={currentValue}
        />

        {showShortcut ? (
          <TextPrimitive
            as="kbd"
            style={{
              fontFamily: monoFontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              color: schemeTokens.foregroundMuted,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.borderSubtle,
              borderRadius: tokens.radii.xs,
              paddingInline: tokens.spacing["1.5"] ?? 6,
              paddingBlock: 1,
              flexShrink: 0,
            }}
            testId={props.testId !== undefined ? `${props.testId}-shortcut` : undefined}
          >
            {props.shortcutHint ?? "/"}
          </TextPrimitive>
        ) : null}

        {showClear ? (
          <PressablePrimitive
            ariaLabel="Clear search"
            onPress={handleClear}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 0,
              backgroundColor: "transparent",
              color: schemeTokens.foregroundMuted,
              cursor: "pointer",
              padding: tokens.spacing["0.5"] ?? 2,
              flexShrink: 0,
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
            type="button"
          >
            <Icon name="x-lg" size={14} />
          </PressablePrimitive>
        ) : null}
      </SurfaceFrame>

      {showSuggestions ? (
        <SurfaceFrame
          ariaLabel={props.ariaLabel ?? "Search suggestions"}
          emphasis="soft"
          id={listboxId}
          radius={tokens.radii.md}
          role="listbox"
          style={{
            position: "absolute",
            top: "100%",
            insetInline: 0,
            marginTop: tokens.spacing["1"] ?? 4,
            padding: tokens.spacing["1"] ?? 4,
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["0.5"] ?? 2,
            zIndex: config.layout.zIndex.dropdown,
            boxSizing: "border-box",
            transformOrigin: "top center",
            animation: reducedMotion
              ? undefined
              : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          tier="floating"
          tone="neutral"
        >
          {suggestions.map((query, index) => (
            <SearchSuggestionRow
              activeBackground={schemeTokens.ramps.brand.step3}
              borderRadius={tokens.radii.sm}
              durationScale={config.motion.durationScale}
              fontFamily={fontFamily}
              fontSize={tokens.typography.sm.fontSize}
              foreground={schemeTokens.foreground}
              gap={tokens.spacing["2"] ?? 8}
              index={index}
              isActive={index === activeIndex}
              key={query}
              onActivate={setActiveIndex}
              onSelect={selectQuery}
              optionId={`${listboxId}-opt-${String(index)}`}
              paddingBlock={tokens.spacing["1.5"] ?? 6}
              paddingInline={tokens.spacing["2"] ?? 8}
              query={query}
              reducedMotion={reducedMotion}
              testId={
                props.testId !== undefined ? `${props.testId}-option-${String(index)}` : undefined
              }
            />
          ))}
        </SurfaceFrame>
      ) : null}
    </Box>
  );
}
