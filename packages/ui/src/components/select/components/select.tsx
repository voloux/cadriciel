import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { createTypeaheadController } from "@voloux/ui/core";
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

import { useAdaptivePresentation } from "../../../hooks/use-adaptive-presentation.js";
import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { flattenSelectOptions } from "../utils/flatten-select-options.js";

import type { ReactElement } from "react";

import type { BoundingRect, TypeaheadController } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SelectProps } from "../types/select-props.js";

interface SelectKeyEvent {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

function findNextEnabledOptionIndex(
  options: ReadonlyArray<{ readonly option: { readonly disabled?: boolean | undefined } }>,
  startIndex: number,
  direction: 1 | -1,
): number {
  const count = options.length;
  if (count === 0) {
    return -1;
  }
  for (let step = 1; step <= count; step += 1) {
    const candidate = (startIndex + direction * step + count * 2) % count;
    if (options[candidate]?.option.disabled !== true) {
      return candidate;
    }
  }
  return -1;
}

function findBoundaryEnabledOptionIndex(
  options: ReadonlyArray<{ readonly option: { readonly disabled?: boolean | undefined } }>,
  fromEnd: boolean,
): number {
  if (fromEnd) {
    for (let idx = options.length - 1; idx >= 0; idx -= 1) {
      if (options[idx]?.option.disabled !== true) {
        return idx;
      }
    }
    return -1;
  }
  for (let idx = 0; idx < options.length; idx += 1) {
    if (options[idx]?.option.disabled !== true) {
      return idx;
    }
  }
  return -1;
}

const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 200, height: 40 };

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

function scrollNodeIntoView(node: unknown): void {
  if (typeof node === "object" && node !== null && "scrollIntoView" in node) {
    const candidate = node.scrollIntoView;
    if (typeof candidate === "function") {
      candidate.call(node, { block: "nearest" });
    }
  }
}

function readAnchorRect(node: unknown): BoundingRect {
  if (hasBoundingRect(node)) {
    const rect = node.getBoundingClientRect();
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }
  return DEFAULT_ANCHOR_RECT;
}

export function Select(props: SelectProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const presentation = useAdaptivePresentation();
  const isNativeSheet = presentation === "native-style";

  const listboxId = useId();
  const containerRef = useRef<unknown>(null);
  const triggerRef = useRef<unknown>(null);
  const activeOptionRef = useRef<unknown>(null);
  const scrollActiveIntoViewRef = useRef(false);
  const typeaheadRef = useRef<{
    readonly labelsKey: string;
    readonly controller: TypeaheadController;
  } | null>(null);

  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(
    props.defaultValue,
  );
  const [open, setOpen] = useState(false);
  const presence = usePresence(open, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [triggerHovered, setTriggerHovered] = useState(false);
  const [triggerFocused, setTriggerFocused] = useState(false);

  const isControlled = props.value !== undefined;
  const selectedValue = props.value ?? uncontrolledValue;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const emphasis = config.defaults.input.emphasis;
  const searchable = props.searchable === true;
  const size = props.size ?? "md";
  const tone = props.tone ?? "brand";

  const allFlatOptions = useMemo(() => flattenSelectOptions(props.options, ""), [props.options]);
  const visibleOptions = useMemo(
    () => flattenSelectOptions(props.options, searchable ? searchQuery : ""),
    [props.options, searchable, searchQuery],
  );

  const selectedOption = useMemo(
    () => allFlatOptions.find((item) => item.option.value === selectedValue)?.option,
    [allFlatOptions, selectedValue],
  );

  const getTypeaheadController = useCallback((): TypeaheadController => {
    const labels = visibleOptions.map((item) => item.option.label);
    const labelsKey = labels.join("\0");
    if (typeaheadRef.current === null || typeaheadRef.current.labelsKey !== labelsKey) {
      typeaheadRef.current = {
        labelsKey,
        controller: createTypeaheadController({ items: labels }),
      };
    }
    return typeaheadRef.current.controller;
  }, [visibleOptions]);

  const closeDropdown = useCallback((): void => {
    setOpen(false);
    setSearchQuery("");
  }, []);

  useOutsidePress(containerRef, closeDropdown, open);

  const { onChange, ref: forwardedRef } = props;

  const assignTriggerRef = useCallback(
    (node: unknown): void => {
      triggerRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  // Keyboard navigation must keep the highlighted option inside the scrollable list.
  useEffect(() => {
    if (open && scrollActiveIntoViewRef.current) {
      scrollActiveIntoViewRef.current = false;
      scrollNodeIntoView(activeOptionRef.current);
    }
  }, [open, activeIndex]);

  const commitSelection = useCallback(
    (optionValue: string, optionDisabled: boolean | undefined): void => {
      if (isDisabled || optionDisabled === true) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(optionValue);
      }
      haptics.trigger("selection");
      setOpen(false);
      setSearchQuery("");
      // The clicked option / search field unmounts with the popover; keep focus on the trigger.
      focusDomElement(triggerRef.current);
      if (onChange !== undefined) {
        onChange(optionValue);
      }
    },
    [isDisabled, isControlled, haptics, onChange],
  );

  const handleToggleOpen = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    haptics.trigger("selection");
    setOpen((prev) => {
      if (prev) {
        setSearchQuery("");
        return false;
      }
      setAnchorRect(readAnchorRect(containerRef.current));
      const currentIdx = allFlatOptions.findIndex((item) => item.option.value === selectedValue);
      setActiveIndex(Math.max(currentIdx, 0));
      return true;
    });
  }, [isDisabled, haptics, allFlatOptions, selectedValue]);

  const handleKeyDown = useCallback(
    (event: SelectKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      scrollActiveIntoViewRef.current = true;

      if (event.key === "Escape" && open) {
        event.preventDefault();
        closeDropdown();
        focusDomElement(triggerRef.current);
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!open) {
          setAnchorRect(readAnchorRect(containerRef.current));
          setOpen(true);
          const firstIdx = findBoundaryEnabledOptionIndex(visibleOptions, false);
          if (firstIdx >= 0) {
            setActiveIndex(firstIdx);
          }
          return;
        }
        const nextIdx = findNextEnabledOptionIndex(visibleOptions, activeIndex, 1);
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
          const lastIdx = findBoundaryEnabledOptionIndex(visibleOptions, true);
          if (lastIdx >= 0) {
            setActiveIndex(lastIdx);
          }
          return;
        }
        const prevIdx = findNextEnabledOptionIndex(visibleOptions, activeIndex, -1);
        if (prevIdx >= 0) {
          setActiveIndex(prevIdx);
        }
        return;
      }

      if (event.key === "Home" && open && visibleOptions.length > 0) {
        event.preventDefault();
        const firstIdx = findBoundaryEnabledOptionIndex(visibleOptions, false);
        if (firstIdx >= 0) {
          setActiveIndex(firstIdx);
        }
        return;
      }

      if (event.key === "End" && open && visibleOptions.length > 0) {
        event.preventDefault();
        const lastIdx = findBoundaryEnabledOptionIndex(visibleOptions, true);
        if (lastIdx >= 0) {
          setActiveIndex(lastIdx);
        }
        return;
      }

      if (event.key === "Enter" && open) {
        event.preventDefault();
        const target = visibleOptions[activeIndex];
        if (target !== undefined) {
          commitSelection(target.option.value, target.option.disabled);
        }
        return;
      }

      if (
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.key !== " "
      ) {
        const matchedIndex = getTypeaheadController().pushChar(event.key, Date.now());
        if (matchedIndex >= 0) {
          const matched = visibleOptions[matchedIndex];
          if (matched !== undefined && matched.option.disabled !== true) {
            setActiveIndex(matchedIndex);
            if (!open) {
              commitSelection(matched.option.value, matched.option.disabled);
            }
          }
        }
      }
    },
    [
      isDisabled,
      open,
      closeDropdown,
      visibleOptions,
      activeIndex,
      commitSelection,
      getTypeaheadController,
    ],
  );

  const handleSearchChange = useCallback((nextText: string): void => {
    setSearchQuery(nextText);
    setActiveIndex(0);
  }, []);

  const handleSearchKeyDown = useCallback(
    (event: SelectKeyEvent): void => {
      scrollActiveIntoViewRef.current = true;
      if (event.key === "Escape") {
        event.preventDefault();
        closeDropdown();
        focusDomElement(triggerRef.current);
        return;
      }
      if (event.key === "ArrowDown" && visibleOptions.length > 0) {
        event.preventDefault();
        const nextIdx = findNextEnabledOptionIndex(visibleOptions, activeIndex, 1);
        if (nextIdx >= 0) {
          setActiveIndex(nextIdx);
        }
        return;
      }
      if (event.key === "ArrowUp" && visibleOptions.length > 0) {
        event.preventDefault();
        const prevIdx = findNextEnabledOptionIndex(visibleOptions, activeIndex, -1);
        if (prevIdx >= 0) {
          setActiveIndex(prevIdx);
        }
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        const target = visibleOptions[activeIndex];
        if (target !== undefined) {
          commitSelection(target.option.value, target.option.disabled);
        }
      }
    },
    [closeDropdown, visibleOptions, activeIndex, commitSelection],
  );

  const floatingPosition = useFloatingPosition({
    open: open && !isNativeSheet,
    anchorRect,
    floatingRect: { x: 0, y: 0, width: anchorRect.width > 0 ? anchorRect.width : 200, height: 280 },
    placement: "bottom-start",
    offset: tokens.spacing["1.5"] ?? 6,
  });
  const openUpward = floatingPosition.placement.startsWith("top");

  const controlHeight = tokens.controlHeights[size];
  const typo = tokens.typography[size];
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const triggerPaddingBySize: Readonly<Record<"sm" | "md" | "lg", number>> = {
    sm: tokens.spacing["2.5"] ?? 10,
    md: tokens.spacing["3"] ?? 12,
    lg: tokens.spacing["3.5"] ?? 14,
  };
  const triggerRadiusBySize: Readonly<Record<"sm" | "md" | "lg", number>> = {
    sm: tokens.radii.sm,
    md: tokens.radii.md,
    lg: tokens.radii.lg,
  };
  const triggerPaddingInline = triggerPaddingBySize[size];
  let triggerRadius = triggerRadiusBySize[size];
  if (config.defaults.input.shape === "pill") {
    triggerRadius = tokens.radii.full;
  } else if (config.defaults.input.shape === "sharp") {
    triggerRadius = 0;
  }

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "column",
      minWidth: 200,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  let triggerSurfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    triggerSurfaceState = "disabled";
  } else if (open || triggerFocused) {
    triggerSurfaceState = "focus";
  } else if (isInvalid) {
    triggerSurfaceState = "invalid";
  } else if (triggerHovered) {
    triggerSurfaceState = "hover";
  }

  const isBorderless = config.defaults.input.borderless && !isInvalid && !triggerFocused && !open;

  let triggerTone = tone;
  if (isInvalid) {
    triggerTone = "danger";
  } else if (!open) {
    triggerTone = "neutral";
  }

  let dropdownAnimation: string | undefined;
  if (!reducedMotion) {
    if (isExiting) {
      dropdownAnimation = isNativeSheet
        ? "vx-slide-down-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards";
    } else {
      dropdownAnimation = isNativeSheet
        ? "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
        : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
  }

  return (
    <Box id={props.id} ref={containerRef} style={wrapperStyle} testId={props.testId}>
      <PressablePrimitive
        ariaControls={listboxId}
        ariaDescribedBy={formField?.describedBy}
        ariaExpanded={open}
        ariaHasPopup="listbox"
        ariaLabel={props.ariaLabel}
        disabled={isDisabled}
        id={formField?.fieldId}
        onBlur={() => {
          setTriggerFocused(false);
        }}
        onFocus={() => {
          setTriggerFocused(shouldShowFocusRing());
        }}
        onHoverIn={() => {
          if (!isDisabled) {
            setTriggerHovered(true);
          }
        }}
        onHoverOut={() => {
          setTriggerHovered(false);
        }}
        onKeyDown={handleKeyDown}
        onPress={handleToggleOpen}
        ref={assignTriggerRef}
        role="combobox"
        style={{
          display: "flex",
          padding: 0,
          margin: 0,
          borderWidth: 0,
          borderRadius: triggerRadius,
          backgroundColor: "transparent",
          boxShadow: triggerFocused
            ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
            : undefined,
          outline: "none",
          cursor: isDisabled ? "not-allowed" : "pointer",
          width: "100%",
        }}
        suppressDefaultFocusRing
        testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
        type="button"
      >
        <SurfaceFrame
          as="span"
          emphasis={emphasis}
          radius={triggerRadius}
          state={triggerSurfaceState}
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
            minHeight: controlHeight,
            width: "100%",
            paddingInline: triggerPaddingInline,
            boxSizing: "border-box",
            borderWidth: isBorderless ? 0 : undefined,
          }}
          tier="recessed"
          tone={triggerTone}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: uiFontFamily,
              fontSize: typo.fontSize,
              lineHeight: `${typo.lineHeight}px`,
              color:
                selectedOption !== undefined
                  ? schemeTokens.foreground
                  : schemeTokens.foregroundMuted,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {selectedOption !== undefined
              ? selectedOption.label
              : (props.placeholder ?? "Select...")}
          </TextPrimitive>
          <MotionView
            rotate={open ? 180 : 0}
            style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}
            tier="micro"
          >
            <Box ariaHidden as="span" style={{ display: "inline-flex", alignItems: "center" }}>
              <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size={16} />
            </Box>
          </MotionView>
        </SurfaceFrame>
      </PressablePrimitive>

      {presence.isMounted ? (
        <MotionView
          style={
            isNativeSheet
              ? {
                  position: "fixed",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: config.layout.zIndex.modal,
                  padding: tokens.spacing["3"] ?? 12,
                  boxSizing: "border-box",
                }
              : {
                  position: "absolute",
                  ...(openUpward
                    ? { bottom: "100%", marginBottom: tokens.spacing["1.5"] ?? 6 }
                    : { top: "100%", marginTop: tokens.spacing["1.5"] ?? 6 }),
                  left: 0,
                  right: 0,
                  zIndex: config.layout.zIndex.dropdown,
                }
          }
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
              maxHeight: 280,
              overflowY: "auto",
              transformOrigin: openUpward ? "bottom center" : "top center",
              animation: dropdownAnimation,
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
                  ariaLabel={props.searchPlaceholder ?? "Search options"}
                  onChangeText={handleSearchChange}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={props.searchPlaceholder ?? "Search..."}
                  style={{
                    flex: 1,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    outline: "none",
                    color: schemeTokens.foreground,
                    fontFamily: uiFontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-search` : undefined}
                  value={searchQuery}
                />
              </Box>
            ) : null}

            <Box
              ariaLabel={props.ariaLabel ?? "Options"}
              id={listboxId}
              role="listbox"
              style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["0.5"] ?? 2 }}
              testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
            >
              {visibleOptions.length === 0 ? (
                <TextPrimitive
                  as="span"
                  style={{
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    paddingBlock: tokens.spacing["2"] ?? 8,
                    fontFamily: uiFontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {props.emptyText ?? "No options found"}
                </TextPrimitive>
              ) : (
                visibleOptions.map((item, idx) => {
                  const isSelected = item.option.value === selectedValue;
                  const isHighlighted = idx === activeIndex;
                  const isItemDisabled = item.option.disabled === true;

                  return (
                    <Box
                      key={item.option.value}
                      style={{ display: "flex", flexDirection: "column" }}
                    >
                      {item.isFirstInGroup && item.groupLabel !== undefined ? (
                        <TextPrimitive
                          as="span"
                          style={{
                            paddingInline: tokens.spacing["2.5"] ?? 10,
                            paddingTop: tokens.spacing["1.5"] ?? 6,
                            paddingBottom: tokens.spacing["0.5"] ?? 2,
                            fontFamily: uiFontFamily,
                            fontSize: tokens.typography.xs.fontSize,
                            fontWeight: resolveFontWeight(config.typography.weights.semibold),
                            letterSpacing: "0.06em",
                            color: schemeTokens.foregroundMuted,
                            textTransform: "uppercase",
                          }}
                        >
                          {item.groupLabel}
                        </TextPrimitive>
                      ) : null}
                      <PressablePrimitive
                        ariaSelected={isSelected}
                        disabled={isItemDisabled}
                        onHoverIn={() => {
                          if (!isItemDisabled) {
                            scrollActiveIntoViewRef.current = false;
                            setActiveIndex(idx);
                          }
                        }}
                        onKeyDown={handleKeyDown}
                        onPress={() => {
                          commitSelection(item.option.value, item.option.disabled);
                        }}
                        ref={isHighlighted ? activeOptionRef : undefined}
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
                          backgroundColor: isHighlighted
                            ? schemeTokens.ramps.neutral.step4
                            : "transparent",
                          color: schemeTokens.foreground,
                          opacity: isItemDisabled ? 0.5 : 1,
                          textAlign: "start",
                          width: "100%",
                          transition: reducedMotion
                            ? undefined
                            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-option-${item.option.value}`
                            : undefined
                        }
                        type="button"
                      >
                        <Box as="span" style={{ display: "flex", flexDirection: "column" }}>
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily: uiFontFamily,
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
                            {item.option.label}
                          </TextPrimitive>
                          {item.option.description !== undefined ? (
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily: uiFontFamily,
                                fontSize: tokens.typography.xs.fontSize,
                                lineHeight: `${tokens.typography.xs.lineHeight}px`,
                                color: schemeTokens.foregroundMuted,
                              }}
                            >
                              {item.option.description}
                            </TextPrimitive>
                          ) : null}
                        </Box>
                        {isSelected ? (
                          <Icon color={schemeTokens.ramps[tone].step11} name="check-lg" size={14} />
                        ) : null}
                      </PressablePrimitive>
                    </Box>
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
