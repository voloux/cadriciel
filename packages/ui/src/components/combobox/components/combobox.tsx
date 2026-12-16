import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

import { fuzzyFilterItems } from "@voloux/ui/core";
import { MotionView, useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  PressablePrimitive,
  Icon,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ComboboxOption } from "../types/combobox-option.js";
import type { ComboboxProps } from "../types/combobox-props.js";

interface ComboboxKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

function resolveInputState(
  disabled: boolean,
  invalid: boolean,
  focused: boolean,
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
  return "rest";
}

function resolveOptionBackground(
  isActive: boolean,
  isSelected: boolean,
  activeColor: string,
  selectedColor: string,
): string {
  if (isActive) {
    return activeColor;
  }
  if (isSelected) {
    return selectedColor;
  }
  return "transparent";
}

function findOptionLabel(options: readonly ComboboxOption[], value: string | undefined): string {
  if (value === undefined) {
    return "";
  }
  for (const option of options) {
    if (option.value === value) {
      return option.label;
    }
  }
  return value;
}

const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 240, height: 40 };

function hasBoundingRect(
  node: unknown,
): node is {
  readonly getBoundingClientRect: () => {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
} {
  return (
    typeof node === "object" &&
    node !== null &&
    "getBoundingClientRect" in node &&
    typeof node.getBoundingClientRect === "function"
  );
}

function readAnchorRect(node: unknown): BoundingRect {
  if (hasBoundingRect(node)) {
    const rect = node.getBoundingClientRect();
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }
  return DEFAULT_ANCHOR_RECT;
}

export function Combobox(props: ComboboxProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const generatedId = useId();
  const containerRef = useRef<unknown>(null);
  const inputRef = useRef<unknown>(null);
  // Inside a FormField the label targets fieldId, which must sit on the input, not the wrapper.
  const fieldInputId = formField?.fieldId;
  const rootId =
    props.id ??
    (fieldInputId !== undefined ? `${fieldInputId}-root` : `voloux-combobox-${generatedId}`);
  const listboxId = `${rootId}-listbox`;

  const isControlled = props.value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(
    props.defaultValue,
  );
  const currentValue = isControlled ? props.value : uncontrolledValue;

  const [open, setOpen] = useState(false);
  const presence = usePresence(open, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [focused, setFocused] = useState(false);
  const selectedLabel = findOptionLabel(props.options, currentValue);
  const [query, setQuery] = useState<string>(selectedLabel);
  // False while the value has no matching option (e.g. options are still loading or are
  // server-filtered); selectedLabel is then only the raw value.
  const isSelectionResolved =
    currentValue === undefined || props.options.some((option) => option.value === currentValue);
  const [trackedValue, setTrackedValue] = useState<string | undefined>(currentValue);
  const [trackedSelectedLabel, setTrackedSelectedLabel] = useState<string>(selectedLabel);
  if (trackedValue !== currentValue || trackedSelectedLabel !== selectedLabel) {
    setTrackedValue(currentValue);
    setTrackedSelectedLabel(selectedLabel);
    // Show a value changed from outside. A label that only resolved later (async options)
    // replaces the text too, unless the user has typed something else in the meantime.
    if (trackedValue !== currentValue || (isSelectionResolved && query === trackedSelectedLabel)) {
      setQuery(selectedLabel);
    }
  }
  const [activeIndex, setActiveIndex] = useState(0);

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const emphasis = config.defaults.input.emphasis;
  let inputRadius = tokens.radii.md;
  if (config.defaults.input.shape === "pill") {
    inputRadius = tokens.radii.full;
  } else if (config.defaults.input.shape === "sharp") {
    inputRadius = 0;
  }
  const isLoading = props.loading === true;
  const trimmedQuery = query.trim();

  const closeDropdown = useCallback((): void => {
    setOpen(false);
    // Text that was typed but never committed must not linger as if it were the value.
    if (isSelectionResolved) {
      setQuery(selectedLabel);
    }
  }, [isSelectionResolved, selectedLabel]);

  useOutsidePress(containerRef, closeDropdown, open);

  const { ref: forwardedRef } = props;

  const assignRootRef = useCallback(
    (node: unknown): void => {
      containerRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const filteredOptions = useMemo(() => {
    // Until the user types, the field shows the selected label; filtering by it would hide
    // every other option when the list is reopened.
    const filterQuery = query === selectedLabel ? "" : query;
    const matches = fuzzyFilterItems(props.options, filterQuery, (option) => option.label);
    return matches.map((entry) => entry.item);
  }, [props.options, query, selectedLabel]);

  const hasExactMatch = useMemo(() => {
    const lower = trimmedQuery.toLowerCase();
    for (const option of props.options) {
      if (option.label.toLowerCase() === lower || option.value.toLowerCase() === lower) {
        return true;
      }
    }
    return false;
  }, [props.options, trimmedQuery]);

  const showCreateRow =
    props.creatable === true && trimmedQuery.length > 0 && !hasExactMatch && !isLoading;

  const totalActionableCount = filteredOptions.length + (showCreateRow ? 1 : 0);
  const clampedActiveIndex =
    totalActionableCount > 0 ? Math.min(activeIndex, totalActionableCount - 1) : -1;

  const activeOptionId = useMemo(() => {
    if (!open || clampedActiveIndex < 0) {
      return undefined;
    }
    if (clampedActiveIndex < filteredOptions.length) {
      const activeOption = filteredOptions[clampedActiveIndex];
      return activeOption !== undefined ? `${rootId}-option-${activeOption.value}` : undefined;
    }
    if (showCreateRow) {
      return `${rootId}-create-option`;
    }
    return undefined;
  }, [open, clampedActiveIndex, filteredOptions, rootId, showCreateRow]);

  const { onChange, onCreateOption } = props;

  const selectOption = useCallback(
    (option: ComboboxOption): void => {
      if (isDisabled || option.disabled === true) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(option.value);
      }
      setQuery(option.label);
      setOpen(false);
      haptics.trigger("selection");
      if (onChange !== undefined) {
        onChange(option.value);
      }
    },
    [isDisabled, isControlled, haptics, onChange],
  );

  const triggerCreate = useCallback((): void => {
    if (isDisabled || trimmedQuery.length === 0) {
      return;
    }
    if (!isControlled) {
      setUncontrolledValue(trimmedQuery);
    }
    setQuery(trimmedQuery);
    setOpen(false);
    haptics.trigger("selection");
    if (onCreateOption !== undefined) {
      onCreateOption(trimmedQuery);
    }
    if (onChange !== undefined) {
      onChange(trimmedQuery);
    }
  }, [isDisabled, trimmedQuery, isControlled, haptics, onCreateOption, onChange]);

  const handleChangeText = useCallback(
    (nextText: string): void => {
      if (isDisabled) {
        return;
      }
      setQuery(nextText);
      setAnchorRect(readAnchorRect(containerRef.current));
      setOpen(true);
      setActiveIndex(0);
    },
    [isDisabled],
  );

  const handleFocus = useCallback((): void => {
    if (!isDisabled) {
      setFocused(true);
      setAnchorRect(readAnchorRect(containerRef.current));
      setOpen(true);
    }
  }, [isDisabled]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  const handleToggleOpen = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    if (open) {
      setOpen(false);
      return;
    }
    setAnchorRect(readAnchorRect(containerRef.current));
    setOpen(true);
    // Arrow keys and typing are handled by the input, so opening from the chevron focuses it.
    focusDomElement(inputRef.current);
  }, [isDisabled, open]);

  const handleKeyDown = useCallback(
    (event: ComboboxKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!open) {
          setOpen(true);
          setActiveIndex(0);
          return;
        }
        if (totalActionableCount > 0) {
          setActiveIndex((prev) => (prev + 1) % totalActionableCount);
        }
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (!open) {
          setOpen(true);
          setActiveIndex(Math.max(0, totalActionableCount - 1));
          return;
        }
        if (totalActionableCount > 0) {
          setActiveIndex((prev) => (prev - 1 + totalActionableCount) % totalActionableCount);
        }
        return;
      }
      if (event.key === "Enter") {
        if (!open) {
          return;
        }
        event.preventDefault();
        if (clampedActiveIndex >= 0 && clampedActiveIndex < filteredOptions.length) {
          const option = filteredOptions[clampedActiveIndex];
          if (option !== undefined) {
            selectOption(option);
          }
          return;
        }
        if (showCreateRow) {
          triggerCreate();
        }
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key === "Tab") {
        closeDropdown();
      }
    },
    [
      isDisabled,
      open,
      closeDropdown,
      totalActionableCount,
      clampedActiveIndex,
      filteredOptions,
      selectOption,
      showCreateRow,
      triggerCreate,
    ],
  );

  const floatingPosition = useFloatingPosition({
    open,
    anchorRect,
    floatingRect: { x: 0, y: 0, width: anchorRect.width > 0 ? anchorRect.width : 240, height: 240 },
    placement: "bottom-start",
    offset: 6,
  });
  const openUpward = floatingPosition.placement.startsWith("top");

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  let popoverAnimation: string | undefined;
  if (!reducedMotion) {
    popoverAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  return (
    <Box
      id={rootId}
      ref={assignRootRef}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        fontFamily,
        ...props.style,
      }}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={emphasis}
        focused={focused}
        radius={inputRadius}
        state={resolveInputState(isDisabled, isInvalid, focused)}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline: 10,
          gap: 8,
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <TextInputPrimitive
          ariaActiveDescendant={activeOptionId}
          ariaControls={listboxId}
          ariaDescribedBy={formField?.describedBy}
          ariaExpanded={open}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Combobox")}
          ariaRequired={formField?.required === true ? true : undefined}
          disabled={isDisabled}
          id={fieldInputId}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={props.placeholder ?? "Search options..."}
          ref={inputRef}
          role="combobox"
          style={{
            flex: 1,
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: schemeTokens.foreground,
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            paddingBlock: 6,
          }}
          testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
          value={query}
        />
        <PressablePrimitive
          ariaExpanded={open}
          ariaLabel={open ? "Collapse options" : "Expand options"}
          disabled={isDisabled}
          onPress={handleToggleOpen}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 24,
            height: 24,
            padding: 0,
            borderWidth: 0,
            backgroundColor: "transparent",
            color: schemeTokens.foregroundMuted,
            cursor: isDisabled ? "not-allowed" : "pointer",
          }}
          testId={props.testId !== undefined ? `${props.testId}-toggle` : undefined}
          type="button"
        >
          <MotionView
            rotate={open ? 180 : 0}
            style={{ display: "inline-flex", alignItems: "center" }}
            tier="micro"
          >
            <Icon name="chevron-down" size={14} />
          </MotionView>
        </PressablePrimitive>
      </SurfaceFrame>

      {presence.isMounted ? (
        <SurfaceFrame
          emphasis="soft"
          radius={tokens.radii.md}
          style={{
            position: "absolute",
            ...(openUpward ? { bottom: "100%", marginBottom: 6 } : { top: "100%", marginTop: 6 }),
            left: 0,
            right: 0,
            zIndex: config.layout.zIndex.dropdown,
            padding: 4,
            display: "flex",
            flexDirection: "column",
            gap: 2,
            maxHeight: 240,
            overflowY: "auto",
            boxSizing: "border-box",
            transformOrigin: openUpward ? "bottom center" : "top center",
            animation: popoverAnimation,
          }}
          tier="floating"
          tone="neutral"
        >
          <Box
            ariaLabel={props.ariaLabel ?? "Options"}
            id={listboxId}
            role="listbox"
            style={{ display: "flex", flexDirection: "column", gap: 2 }}
            testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
          >
            {isLoading ? (
              <Box
                style={{ paddingBlock: 8, paddingInline: 10, color: schemeTokens.foregroundMuted }}
                testId={props.testId !== undefined ? `${props.testId}-loading` : undefined}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.sm.fontSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  Loading...
                </TextPrimitive>
              </Box>
            ) : null}

            {!isLoading && filteredOptions.length === 0 && !showCreateRow ? (
              <Box
                style={{ paddingBlock: 8, paddingInline: 10 }}
                testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.sm.fontSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {props.emptyMessage ?? "No results found"}
                </TextPrimitive>
              </Box>
            ) : null}

            {!isLoading
              ? filteredOptions.map((option, optionIdx) => {
                  const isSelected = currentValue === option.value;
                  const isActive = optionIdx === clampedActiveIndex;
                  const optionId = `${rootId}-option-${option.value}`;
                  const backgroundColor = resolveOptionBackground(
                    isActive,
                    isSelected,
                    schemeTokens.ramps.brand.step3,
                    schemeTokens.ramps.neutral.step3,
                  );

                  return (
                    <PressablePrimitive
                      ariaSelected={isSelected}
                      disabled={option.disabled === true}
                      id={optionId}
                      key={option.value}
                      onHoverIn={() => {
                        setActiveIndex(optionIdx);
                      }}
                      onPress={() => {
                        selectOption(option);
                      }}
                      role="option"
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        paddingBlock: 7,
                        paddingInline: 10,
                        borderRadius: tokens.radii.sm,
                        borderWidth: 0,
                        backgroundColor,
                        color: schemeTokens.foreground,
                        opacity: option.disabled === true ? 0.5 : 1,
                        cursor: option.disabled === true ? "not-allowed" : "pointer",
                        textAlign: "start",
                        width: "100%",
                        transition: reducedMotion
                          ? undefined
                          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                      }}
                      testId={
                        props.testId !== undefined
                          ? `${props.testId}-option-${option.value}`
                          : undefined
                      }
                      type="button"
                    >
                      <Box as="span" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <TextPrimitive
                          as="span"
                          style={{
                            fontSize: tokens.typography.sm.fontSize,
                            fontWeight: resolveFontWeight(
                              isSelected
                                ? config.typography.weights.semibold
                                : config.typography.weights.regular,
                            ),
                            color: schemeTokens.foreground,
                          }}
                        >
                          {option.label}
                        </TextPrimitive>
                        {option.description !== undefined ? (
                          <TextPrimitive
                            as="span"
                            style={{
                              fontSize: tokens.typography.xs.fontSize,
                              color: schemeTokens.foregroundMuted,
                            }}
                          >
                            {option.description}
                          </TextPrimitive>
                        ) : null}
                      </Box>
                      {isSelected ? (
                        <Icon color={schemeTokens.ramps.brand.step11} name="check-lg" size={14} />
                      ) : null}
                    </PressablePrimitive>
                  );
                })
              : null}

            {showCreateRow ? (
              <PressablePrimitive
                ariaSelected={false}
                id={`${rootId}-create-option`}
                onHoverIn={() => {
                  setActiveIndex(filteredOptions.length);
                }}
                onPress={triggerCreate}
                role="option"
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  paddingBlock: 7,
                  paddingInline: 10,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor:
                    clampedActiveIndex === filteredOptions.length
                      ? schemeTokens.ramps.brand.step3
                      : "transparent",
                  color: schemeTokens.ramps.brand.step11,
                  cursor: "pointer",
                  width: "100%",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={props.testId !== undefined ? `${props.testId}-create` : undefined}
                type="button"
              >
                <Icon name="plus-lg" size={14} />
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: schemeTokens.ramps.brand.step11,
                  }}
                >
                  {`Create "${trimmedQuery}"`}
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
          </Box>
        </SurfaceFrame>
      ) : null}
    </Box>
  );
}
