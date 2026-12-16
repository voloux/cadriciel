import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { createSelectionMachine } from "@voloux/ui/core";
import { MotionView, useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { MultiSelectOption } from "../types/multi-select-option.js";
import type { MultiSelectProps } from "../types/multi-select-props.js";

interface MultiSelectKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface AttributeTarget {
  readonly setAttribute: (name: string, value: string) => void;
}

function isAttributeTarget(value: unknown): value is AttributeTarget {
  return (
    typeof value === "object" &&
    value !== null &&
    "setAttribute" in value &&
    typeof value.setAttribute === "function"
  );
}

function findNextEnabledIndex(
  options: readonly MultiSelectOption[],
  startIndex: number,
  direction: 1 | -1,
): number {
  const count = options.length;
  if (count === 0) {
    return -1;
  }
  for (let step = 1; step <= count; step += 1) {
    const candidate = (startIndex + direction * step + count * 2) % count;
    if (options[candidate]?.disabled !== true) {
      return candidate;
    }
  }
  return -1;
}

function findBoundaryIndex(options: readonly MultiSelectOption[], fromEnd: boolean): number {
  if (fromEnd) {
    for (let idx = options.length - 1; idx >= 0; idx -= 1) {
      if (options[idx]?.disabled !== true) {
        return idx;
      }
    }
    return -1;
  }
  for (let idx = 0; idx < options.length; idx += 1) {
    if (options[idx]?.disabled !== true) {
      return idx;
    }
  }
  return -1;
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

export function MultiSelect(props: MultiSelectProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const listboxId = useId();
  const containerRef = useRef<unknown>(null);
  const listboxRef = useRef<unknown>(null);

  const [uncontrolledValues, setUncontrolledValues] = useState<readonly string[]>(
    () => props.defaultValue ?? [],
  );
  const [open, setOpen] = useState(false);
  const presence = usePresence(open, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [triggerFocused, setTriggerFocused] = useState(false);

  const isControlled = props.value !== undefined;
  const currentValues = props.value ?? uncontrolledValues;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const emphasis = config.defaults.input.emphasis;
  const searchable = props.searchable ?? true;
  const maxVisibleChips = Math.max(1, props.maxVisibleChips ?? 3);
  const tone = props.tone ?? "brand";

  const enabledItemValues = useMemo(() => {
    const items: string[] = [];
    for (const opt of props.options) {
      if (opt.disabled !== true) {
        items.push(opt.value);
      }
    }
    return items;
  }, [props.options]);

  const selectedOptions = useMemo(() => {
    const result: MultiSelectOption[] = [];
    for (const val of currentValues) {
      const found = props.options.find((opt) => opt.value === val);
      if (found !== undefined) {
        result.push(found);
      }
    }
    return result;
  }, [props.options, currentValues]);

  const visibleChips = useMemo(
    () => selectedOptions.slice(0, maxVisibleChips),
    [selectedOptions, maxVisibleChips],
  );
  const overflowCount = Math.max(0, selectedOptions.length - visibleChips.length);

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!searchable || q.length === 0) {
      return props.options;
    }
    return props.options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description?.toLowerCase().includes(q) ?? false),
    );
  }, [props.options, searchable, searchQuery]);

  const closeDropdown = useCallback((): void => {
    setOpen(false);
    setSearchQuery("");
  }, []);

  useOutsidePress(containerRef, closeDropdown, open);

  useEffect(() => {
    if (open && isAttributeTarget(listboxRef.current)) {
      listboxRef.current.setAttribute("aria-multiselectable", "true");
    }
  }, [open]);

  const { onChange } = props;

  const commitSelection = useCallback(
    (nextValues: readonly string[]): void => {
      if (!isControlled) {
        setUncontrolledValues(nextValues);
      }
      haptics.trigger("selection");
      if (onChange !== undefined) {
        onChange(nextValues);
      }
    },
    [isControlled, haptics, onChange],
  );

  // The selection machine only knows enabled options; values held by disabled options are
  // locked in place and must survive every toggle / select-all / clear.
  const lockedValues = useMemo(() => {
    const disabledValues = new Set<string>();
    for (const option of props.options) {
      if (option.disabled === true) {
        disabledValues.add(option.value);
      }
    }
    return currentValues.filter((value) => disabledValues.has(value));
  }, [props.options, currentValues]);
  const machineMin =
    props.min === undefined ? undefined : Math.max(0, props.min - lockedValues.length);
  const machineMax =
    props.max === undefined ? undefined : Math.max(0, props.max - lockedValues.length);

  const createMachine = useCallback(
    () =>
      createSelectionMachine({
        items: enabledItemValues,
        mode: "multiple",
        initialSelected: currentValues,
        minSelected: machineMin,
        maxSelected: machineMax,
      }),
    [enabledItemValues, currentValues, machineMin, machineMax],
  );

  const handleToggleOption = useCallback(
    (optionValue: string, optionDisabled: boolean | undefined): void => {
      if (isDisabled || optionDisabled === true) {
        return;
      }
      const next = createMachine().toggle(optionValue);
      commitSelection([...lockedValues, ...next]);
    },
    [isDisabled, createMachine, lockedValues, commitSelection],
  );

  const handleRemoveChip = useCallback(
    (optionValue: string): void => {
      if (isDisabled) {
        return;
      }
      const next = createMachine().deselect(optionValue);
      commitSelection([...lockedValues, ...next]);
    },
    [isDisabled, createMachine, lockedValues, commitSelection],
  );

  const handleSelectAll = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const next = createMachine().selectAll();
    commitSelection([...lockedValues, ...next]);
  }, [isDisabled, createMachine, lockedValues, commitSelection]);

  const handleClearAll = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const next = createMachine().clearAll();
    commitSelection([...lockedValues, ...next]);
  }, [isDisabled, createMachine, lockedValues, commitSelection]);

  const handleToggleOpen = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    haptics.trigger("selection");
    setOpen((prev) => {
      if (prev) {
        setSearchQuery("");
      } else {
        setAnchorRect(readAnchorRect(containerRef.current));
      }
      return !prev;
    });
  }, [isDisabled, haptics]);

  const handleKeyDown = useCallback(
    (event: MultiSelectKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.key === "Escape" && open) {
        event.preventDefault();
        closeDropdown();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!open) {
          setAnchorRect(readAnchorRect(containerRef.current));
          setOpen(true);
          const firstIdx = findBoundaryIndex(filteredOptions, false);
          if (firstIdx >= 0) {
            setActiveIndex(firstIdx);
          }
          return;
        }
        const nextIdx = findNextEnabledIndex(filteredOptions, activeIndex, 1);
        if (nextIdx >= 0) {
          setActiveIndex(nextIdx);
        }
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (!open) {
          setAnchorRect(readAnchorRect(containerRef.current));
          setOpen(true);
          const lastIdx = findBoundaryIndex(filteredOptions, true);
          if (lastIdx >= 0) {
            setActiveIndex(lastIdx);
          }
          return;
        }
        const prevIdx = findNextEnabledIndex(filteredOptions, activeIndex, -1);
        if (prevIdx >= 0) {
          setActiveIndex(prevIdx);
        }
        return;
      }
      if (event.key === "Home" && open) {
        event.preventDefault();
        const firstIdx = findBoundaryIndex(filteredOptions, false);
        if (firstIdx >= 0) {
          setActiveIndex(firstIdx);
        }
        return;
      }
      if (event.key === "End" && open) {
        event.preventDefault();
        const lastIdx = findBoundaryIndex(filteredOptions, true);
        if (lastIdx >= 0) {
          setActiveIndex(lastIdx);
        }
        return;
      }
      if ((event.key === "Enter" || event.key === " ") && open) {
        const target = filteredOptions[activeIndex];
        if (target !== undefined) {
          event.preventDefault();
          handleToggleOption(target.value, target.disabled);
        }
      }
    },
    [isDisabled, open, closeDropdown, filteredOptions, activeIndex, handleToggleOption],
  );

  let triggerSurfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    triggerSurfaceState = "disabled";
  } else if (open || triggerFocused) {
    triggerSurfaceState = "focus";
  } else if (isInvalid) {
    triggerSurfaceState = "invalid";
  }

  let triggerRadius = tokens.radii.md;
  if (config.defaults.input.shape === "pill") {
    triggerRadius = tokens.radii.full;
  } else if (config.defaults.input.shape === "sharp") {
    triggerRadius = 0;
  }
  const isBorderless = config.defaults.input.borderless && !isInvalid && !triggerFocused && !open;

  let triggerTone = tone;
  if (isInvalid) {
    triggerTone = "danger";
  } else if (!open) {
    triggerTone = "neutral";
  }

  const floatingPosition = useFloatingPosition({
    open,
    anchorRect,
    floatingRect: { x: 0, y: 0, width: anchorRect.width > 0 ? anchorRect.width : 240, height: 300 },
    placement: "bottom-start",
    offset: tokens.spacing["1.5"] ?? 6,
  });
  const openUpward = floatingPosition.placement.startsWith("top");

  let popoverAnimation: string | undefined;
  if (!reducedMotion) {
    popoverAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "column",
      minWidth: 240,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  return (
    <Box
      id={props.id}
      onKeyDown={handleKeyDown}
      ref={containerRef}
      style={wrapperStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={emphasis}
        focused={triggerFocused}
        radius={triggerRadius}
        ref={props.ref}
        state={triggerSurfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing["2"] ?? 8,
          minHeight: tokens.controlHeights.md,
          paddingInline: tokens.spacing["2.5"] ?? 10,
          paddingBlock: tokens.spacing["1"] ?? 4,
          borderWidth: isBorderless ? 0 : undefined,
          boxSizing: "border-box",
          opacity: isDisabled ? 0.55 : 1,
        }}
        tier="raised"
        tone={triggerTone}
      >
        <Box
          onClick={handleToggleOpen}
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
            flex: 1,
            minWidth: 0,
            cursor: isDisabled ? "not-allowed" : "pointer",
          }}
        >
          {visibleChips.length === 0 ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.md.fontSize,
                lineHeight: `${tokens.typography.md.lineHeight}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {props.placeholder ?? "Select options..."}
            </TextPrimitive>
          ) : (
            visibleChips.map((opt) => (
              <SurfaceFrame
                as="span"
                emphasis="soft"
                key={opt.value}
                radius={tokens.radii.sm}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["1.5"] ?? 6,
                  paddingBlock: tokens.spacing["0.5"] ?? 2,
                  animation: reducedMotion
                    ? undefined
                    : "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
                testID={
                  props.testId !== undefined ? `${props.testId}-chip-${opt.value}` : undefined
                }
                tier="base"
                tone={tone}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${tokens.typography.xs.lineHeight}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: schemeTokens.ramps[tone].step11,
                  }}
                >
                  {opt.label}
                </TextPrimitive>
                <Box
                  as="span"
                  onClick={(event) => {
                    event.stopPropagation();
                  }}
                  style={{ display: "inline-flex" }}
                >
                  <PressablePrimitive
                    ariaLabel={`Remove ${opt.label}`}
                    disabled={isDisabled}
                    onPress={() => {
                      handleRemoveChip(opt.value);
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 0,
                      margin: 0,
                      borderWidth: 0,
                      backgroundColor: "transparent",
                      color: schemeTokens.ramps[tone].step11,
                    }}
                    testId={
                      props.testId !== undefined
                        ? `${props.testId}-chip-remove-${opt.value}`
                        : undefined
                    }
                    type="button"
                  >
                    <Icon color={schemeTokens.ramps[tone].step11} name="x-lg" size={12} />
                  </PressablePrimitive>
                </Box>
              </SurfaceFrame>
            ))
          )}

          {overflowCount > 0 ? (
            <SurfaceFrame
              as="span"
              emphasis="soft"
              radius={tokens.radii.sm}
              style={{
                display: "inline-flex",
                alignItems: "center",
                paddingInline: tokens.spacing["1.5"] ?? 6,
                paddingBlock: tokens.spacing["0.5"] ?? 2,
              }}
              testID={props.testId !== undefined ? `${props.testId}-overflow` : undefined}
              tier="base"
              tone="neutral"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${tokens.typography.xs.lineHeight}px`,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.foregroundMuted,
                }}
              >
                {`+${String(overflowCount)}`}
              </TextPrimitive>
            </SurfaceFrame>
          ) : null}
        </Box>

        <PressablePrimitive
          ariaControls={listboxId}
          ariaExpanded={open}
          ariaDescribedBy={formField?.describedBy}
          ariaHasPopup="listbox"
          ariaLabel={
            props.ariaLabel ?? (formField?.labelId !== undefined ? undefined : "Toggle options")
          }
          disabled={isDisabled}
          id={formField?.fieldId}
          onBlur={() => {
            setTriggerFocused(false);
          }}
          onFocus={() => {
            setTriggerFocused(shouldShowFocusRing());
          }}
          onPress={handleToggleOpen}
          role="combobox"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: tokens.spacing["1"] ?? 4,
            margin: 0,
            borderWidth: 0,
            backgroundColor: "transparent",
            flexShrink: 0,
          }}
          suppressDefaultFocusRing
          testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
          type="button"
        >
          <MotionView
            rotate={open ? 180 : 0}
            style={{ display: "inline-flex", alignItems: "center" }}
            tier="micro"
          >
            <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size={16} />
          </MotionView>
        </PressablePrimitive>
      </SurfaceFrame>

      {presence.isMounted ? (
        <MotionView
          style={{
            position: "absolute",
            ...(openUpward
              ? { bottom: "100%", marginBottom: tokens.spacing["1.5"] ?? 6 }
              : { top: "100%", marginTop: tokens.spacing["1.5"] ?? 6 }),
            left: 0,
            right: 0,
            zIndex: config.layout.zIndex.dropdown,
          }}
          tier="micro"
        >
          <SurfaceFrame
            emphasis="soft"
            padding={tokens.spacing["1.5"] ?? 6}
            radius={tokens.radii.md}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["1"] ?? 4,
              maxHeight: 300,
              overflowY: "auto",
              transformOrigin: openUpward ? "bottom center" : "top center",
              animation: popoverAnimation,
            }}
            tier="floating"
            tone="neutral"
          >
            {searchable ? (
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["1.5"] ?? 6,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1.5"] ?? 6,
                  borderWidth: 0,
                  borderBottomWidth: 1,
                  borderStyle: "solid",
                  borderBottomColor: schemeTokens.borderSubtle,
                }}
              >
                <Icon color={schemeTokens.foregroundMuted} name="search" size={14} />
                <TextInputPrimitive
                  ariaLabel={props.searchPlaceholder ?? "Filter options"}
                  onChangeText={(nextText) => {
                    setSearchQuery(nextText);
                    setActiveIndex(0);
                  }}
                  onKeyDown={(event) => {
                    // This listener is native; without stopPropagation the same key would also
                    // reach the container's React onKeyDown (Enter toggled twice, Space toggled
                    // the active option instead of typing a space).
                    event.stopPropagation();
                    if (event.key !== " ") {
                      handleKeyDown(event);
                    }
                  }}
                  placeholder={props.searchPlaceholder ?? "Search..."}
                  style={{
                    flex: 1,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    outline: "none",
                    color: schemeTokens.foreground,
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-search` : undefined}
                  value={searchQuery}
                />
              </Box>
            ) : null}

            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderWidth: 0,
                borderBottomWidth: 1,
                borderStyle: "solid",
                borderBottomColor: schemeTokens.borderSubtle,
              }}
            >
              <PressablePrimitive
                disabled={isDisabled}
                onPress={handleSelectAll}
                style={{
                  borderWidth: 0,
                  padding: 0,
                  backgroundColor: "transparent",
                  color: schemeTokens.ramps[tone].step11,
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                }}
                testId={props.testId !== undefined ? `${props.testId}-select-all` : undefined}
                type="button"
              >
                <TextPrimitive as="span">{props.selectAllLabel ?? "Select all"}</TextPrimitive>
              </PressablePrimitive>
              <PressablePrimitive
                disabled={isDisabled}
                onPress={handleClearAll}
                style={{
                  borderWidth: 0,
                  padding: 0,
                  backgroundColor: "transparent",
                  color: schemeTokens.foregroundMuted,
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.medium),
                }}
                testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
                type="button"
              >
                <TextPrimitive as="span">{props.clearLabel ?? "Clear"}</TextPrimitive>
              </PressablePrimitive>
            </Box>

            <Box
              ariaLabel={props.ariaLabel ?? "Options"}
              id={listboxId}
              ref={listboxRef}
              role="listbox"
              style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["0.5"] ?? 2 }}
              testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
            >
              {filteredOptions.length === 0 ? (
                <TextPrimitive
                  as="span"
                  style={{
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    paddingBlock: tokens.spacing["2"] ?? 8,
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {props.emptyText ?? "No options found"}
                </TextPrimitive>
              ) : (
                filteredOptions.map((option, idx) => {
                  const isSelected = currentValues.includes(option.value);
                  const isItemDisabled = isDisabled || option.disabled === true;
                  const isHighlighted = idx === activeIndex;
                  let optionBg = "transparent";
                  if (isHighlighted) {
                    optionBg = schemeTokens.ramps.neutral.step4;
                  } else if (isSelected) {
                    optionBg = schemeTokens.ramps.neutral.step3;
                  }

                  return (
                    <PressablePrimitive
                      ariaSelected={isSelected}
                      disabled={isItemDisabled}
                      key={option.value}
                      onHoverIn={() => {
                        if (!isItemDisabled) {
                          setActiveIndex(idx);
                        }
                      }}
                      onPress={() => {
                        handleToggleOption(option.value, option.disabled);
                      }}
                      role="option"
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: tokens.spacing["2"] ?? 8,
                        paddingInline: tokens.spacing["2.5"] ?? 10,
                        paddingBlock: tokens.spacing["1.5"] ?? 6,
                        borderRadius: tokens.radii.sm,
                        borderWidth: 0,
                        backgroundColor: optionBg,
                        opacity: isItemDisabled ? 0.5 : 1,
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
                      <Box as="span" style={{ display: "flex", flexDirection: "column" }}>
                        <TextPrimitive
                          as="span"
                          style={{
                            fontFamily:
                              config.typography.fontFamily[config.typography.roles.ui].join(", "),
                            fontSize: tokens.typography.sm.fontSize,
                            lineHeight: `${tokens.typography.sm.lineHeight}px`,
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
                              fontFamily:
                                config.typography.fontFamily[config.typography.roles.ui].join(", "),
                              fontSize: tokens.typography.xs.fontSize,
                              lineHeight: `${tokens.typography.xs.lineHeight}px`,
                              color: schemeTokens.foregroundMuted,
                            }}
                          >
                            {option.description}
                          </TextPrimitive>
                        ) : null}
                      </Box>
                      {isSelected ? (
                        <Icon color={schemeTokens.ramps[tone].step11} name="check-lg" size={14} />
                      ) : null}
                    </PressablePrimitive>
                  );
                })
              )}
            </Box>
          </SurfaceFrame>
        </MotionView>
      ) : null}
    </Box>
  );
}
