import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActiveFilter } from "../types/active-filter.js";
import type { FilterBarProps } from "../types/filter-bar-props.js";
import type { FilterOperator } from "../types/filter-operator.js";
import type { SavedFilterView } from "../types/saved-filter-view.js";

const OPERATORS: readonly FilterOperator[] = ["is", "contains", "between"];

export function FilterBar(props: FilterBarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";

  const [selectedFacetId, setSelectedFacetId] = useState<string>(props.facets[0]?.id ?? "");
  const [selectedOperator, setSelectedOperator] = useState<FilterOperator>("is");
  const [draftValue, setDraftValue] = useState("");
  const [draftValueTo, setDraftValueTo] = useState("");
  const [optionPickerOpen, setOptionPickerOpen] = useState(false);
  const [activeViewElement, setActiveViewElement] = useState<unknown>(null);
  const [hoveredControlKey, setHoveredControlKey] = useState<string | null>(null);
  const [focusedControlKey, setFocusedControlKey] = useState<string | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  const filterIdCounterRef = useRef(0);
  const savedViewsContainerRef = useRef<unknown>(null);
  const savedViewRefs = useRef<Map<string, unknown>>(new Map());
  const optionTriggerRef = useRef<unknown>(null);

  const focusControl = useCallback(
    (key: string): void => {
      if (focusModality.shouldShowFocusRing()) {
        setFocusedControlKey(key);
      }
    },
    [focusModality],
  );

  // Track the active saved view from props, not from ref callbacks: when no view is active
  // any more (e.g. after a reset) the sliding highlight has to go away with it.
  const { activeViewId, savedViews } = props;
  useEffect(() => {
    const next =
      activeViewId !== undefined ? (savedViewRefs.current.get(activeViewId) ?? null) : null;
    setActiveViewElement((previous: unknown) => (previous === next ? previous : next));
  }, [activeViewId, savedViews]);

  const optionPickerPresence = usePresence(optionPickerOpen, { reducedMotion });
  const savedViewIndicator = useSlidingIndicator({
    containerRef: savedViewsContainerRef,
    activeElement: activeViewElement,
    reducedMotion,
  });

  const selectedFacet = useMemo(
    () => props.facets.find((facet) => facet.id === selectedFacetId) ?? props.facets[0],
    [props.facets, selectedFacetId],
  );
  const effectiveFacetId = selectedFacet?.id ?? "";
  const activeFacetOptions = selectedFacet?.options;

  const { activeFilters, onChange, onSearchChange, onSelectView } = props;

  const handleAddFilter = useCallback((): void => {
    const trimmed = draftValue.trim();
    if (effectiveFacetId.length === 0 || trimmed.length === 0) {
      return;
    }
    // The counter restarts on every mount while `activeFilters` is owned by the caller, so
    // skip ids that are already taken (duplicate ids would remove two chips at once).
    const takenIds = new Set(activeFilters.map((filter) => filter.id));
    let nextId: string;
    do {
      filterIdCounterRef.current += 1;
      nextId = `${effectiveFacetId}-${selectedOperator}-${trimmed}-${String(filterIdCounterRef.current)}`;
    } while (takenIds.has(nextId));
    const nextFilter: ActiveFilter = {
      id: nextId,
      facetId: effectiveFacetId,
      operator: selectedOperator,
      value: trimmed,
      valueTo:
        selectedOperator === "between" && draftValueTo.trim().length > 0
          ? draftValueTo.trim()
          : undefined,
    };
    haptics.trigger("selection");
    onChange([...activeFilters, nextFilter]);
    setDraftValue("");
    setDraftValueTo("");
    setOptionPickerOpen(false);
  }, [
    effectiveFacetId,
    selectedOperator,
    draftValue,
    draftValueTo,
    activeFilters,
    haptics,
    onChange,
  ]);

  const handleRemoveFilter = useCallback(
    (filterId: string): void => {
      haptics.trigger("selection");
      onChange(activeFilters.filter((filter) => filter.id !== filterId));
    },
    [activeFilters, haptics, onChange],
  );

  const handleReset = useCallback((): void => {
    haptics.trigger("selection");
    onChange([]);
    if (onSearchChange !== undefined) {
      onSearchChange("");
    }
  }, [haptics, onChange, onSearchChange]);

  const handleSelectView = useCallback(
    (view: SavedFilterView): void => {
      haptics.trigger("selection");
      onChange(view.filters);
      if (onSelectView !== undefined) {
        onSelectView(view);
      }
    },
    [haptics, onChange, onSelectView],
  );

  const facetLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const facet of props.facets) {
      map.set(facet.id, facet.label);
    }
    return map;
  }, [props.facets]);

  const hasActiveState =
    activeFilters.length > 0 || (props.searchQuery !== undefined && props.searchQuery.length > 0);

  const containerStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2.5"] ?? 10,
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

  return (
    <SurfaceFrame
      emphasis="soft"
      id={props.id}
      padding={tokens.spacing["3"] ?? 12}
      radius={tokens.radii.lg}
      ref={props.ref}
      ariaLabel={props.ariaLabel ?? "Filter toolbar"}
      role="toolbar"
      style={containerStyle}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: tokens.spacing["2"] ?? 8,
        }}
      >
        {onSearchChange !== undefined ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1.5"] ?? 6,
              paddingInline: tokens.spacing["2.5"] ?? 10,
              height: tokens.controlHeights.sm,
              borderRadius: tokens.radii.md,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.borderStrong,
              backgroundColor: schemeTokens.canvas,
              // The input drops its own outline, so the field frame carries the ring.
              boxShadow: searchFocused ? focusRingShadow : undefined,
              minWidth: 180,
            }}
          >
            <Icon color={schemeTokens.foregroundMuted} name="search" size={14} />
            <TextInputPrimitive
              ariaLabel="Search filters"
              inputType="search"
              onBlur={() => {
                setSearchFocused(false);
              }}
              onChangeText={onSearchChange}
              onFocus={() => {
                setSearchFocused(true);
              }}
              placeholder={props.searchPlaceholder ?? "Search…"}
              style={{
                flex: 1,
                borderWidth: 0,
                backgroundColor: "transparent",
                color: schemeTokens.foreground,
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                outline: "none",
              }}
              testId={props.testId !== undefined ? `${props.testId}-search` : undefined}
              value={props.searchQuery ?? ""}
            />
          </Box>
        ) : null}

        {props.savedViews !== undefined && props.savedViews.length > 0 ? (
          <Box
            ref={(el) => {
              savedViewsContainerRef.current = el;
            }}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1"] ?? 4,
            }}
          >
            {activeViewElement !== null &&
            savedViewIndicator.ready &&
            savedViewIndicator.rect !== null ? (
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  borderRadius: tokens.radii.full,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.ramps.brand.step9,
                  backgroundColor: schemeTokens.ramps.brand.step3,
                  pointerEvents: "none",
                  boxSizing: "border-box",
                  transform: `translate3d(${String(savedViewIndicator.rect.x)}px, ${String(savedViewIndicator.rect.y)}px, 0)`,
                  width: savedViewIndicator.rect.width,
                  height: savedViewIndicator.rect.height,
                  transition:
                    typeof savedViewIndicator.indicatorStyle.transition === "string"
                      ? savedViewIndicator.indicatorStyle.transition
                      : undefined,
                }}
              />
            ) : null}
            {props.savedViews.map((view) => {
              const isActive = props.activeViewId === view.id;
              const indicatorCoversView = activeViewElement !== null && savedViewIndicator.ready;
              let viewBorderColor = schemeTokens.borderSubtle;
              let viewBgColor = schemeTokens.canvas;
              if (isActive) {
                viewBorderColor = indicatorCoversView
                  ? "transparent"
                  : schemeTokens.ramps.brand.step9;
                viewBgColor = indicatorCoversView ? "transparent" : schemeTokens.ramps.brand.step3;
              }
              return (
                <PressablePrimitive
                  ariaPressed={isActive}
                  key={view.id}
                  onPress={() => {
                    handleSelectView(view);
                  }}
                  ref={(el) => {
                    if (el === null) {
                      savedViewRefs.current.delete(view.id);
                    } else {
                      savedViewRefs.current.set(view.id, el);
                    }
                  }}
                  style={{
                    position: "relative",
                    zIndex: 1,
                    height: tokens.controlHeights.sm,
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    borderRadius: tokens.radii.full,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: viewBorderColor,
                    backgroundColor: viewBgColor,
                    color: isActive ? schemeTokens.ramps.brand.step11 : schemeTokens.foreground,
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-view-${view.id}` : undefined
                  }
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      lineHeight: `${tokens.typography.xs.lineHeight}px`,
                      fontWeight: resolveFontWeight(config.typography.weights.medium),
                      color: isActive ? schemeTokens.ramps.brand.step11 : schemeTokens.foreground,
                    }}
                  >
                    {view.label}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </Box>
        ) : null}

        {hasActiveState ? (
          <PressablePrimitive
            ariaLabel="Reset filters"
            onBlur={() => {
              setFocusedControlKey((prev) => (prev === "reset" ? null : prev));
            }}
            onFocus={() => {
              focusControl("reset");
            }}
            onHoverIn={() => {
              setHoveredControlKey("reset");
            }}
            onHoverOut={() => {
              setHoveredControlKey((prev) => (prev === "reset" ? null : prev));
            }}
            onPress={handleReset}
            style={{
              marginInlineStart: "auto",
              height: tokens.controlHeights.sm,
              paddingInline: tokens.spacing["2.5"] ?? 10,
              borderRadius: tokens.radii.md,
              borderWidth: 0,
              outlineStyle: "none",
              backgroundColor:
                hoveredControlKey === "reset" ? schemeTokens.ramps.danger.step3 : "transparent",
              boxShadow: focusedControlKey === "reset" ? focusRingShadow : undefined,
              color: schemeTokens.ramps.danger.step11,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-reset` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${tokens.typography.xs.lineHeight}px`,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.ramps.danger.step11,
              }}
            >
              Reset filters
            </TextPrimitive>
          </PressablePrimitive>
        ) : null}
      </Box>

      {props.facets.length > 0 ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: tokens.spacing["2"] ?? 8,
            paddingTop: tokens.spacing["2"] ?? 8,
            borderWidth: 0,
            borderStyle: "solid",
            borderTopWidth: 1,
            borderTopColor: schemeTokens.borderSubtle,
          }}
        >
          <Box
            style={{
              display: "inline-flex",
              flexDirection: "row",
              gap: 2,
              padding: 2,
              borderRadius: tokens.radii.md,
              backgroundColor: schemeTokens.ramps.neutral.step2,
            }}
          >
            {props.facets.map((facet) => {
              const isSelected = facet.id === effectiveFacetId;
              const controlKey = `facet-${facet.id}`;
              let facetBg = "transparent";
              if (isSelected) {
                facetBg = schemeTokens.canvas;
              } else if (hoveredControlKey === controlKey) {
                facetBg = schemeTokens.ramps.neutral.step3;
              }
              let facetShadow: string | undefined;
              if (focusedControlKey === controlKey) {
                facetShadow = focusRingShadow;
              } else if (isSelected) {
                facetShadow =
                  scheme === "dark"
                    ? "0 1px 2px rgba(0, 0, 0, 0.35)"
                    : "0 1px 2px rgba(0, 0, 0, 0.08)";
              }
              return (
                <PressablePrimitive
                  ariaPressed={isSelected}
                  key={facet.id}
                  onBlur={() => {
                    setFocusedControlKey((prev) => (prev === controlKey ? null : prev));
                  }}
                  onFocus={() => {
                    focusControl(controlKey);
                  }}
                  onHoverIn={() => {
                    setHoveredControlKey(controlKey);
                  }}
                  onHoverOut={() => {
                    setHoveredControlKey((prev) => (prev === controlKey ? null : prev));
                  }}
                  onPress={() => {
                    if (facet.id !== effectiveFacetId) {
                      // A value picked for one facet is not a valid draft for another.
                      setDraftValue("");
                      setDraftValueTo("");
                    }
                    setSelectedFacetId(facet.id);
                    setOptionPickerOpen(false);
                  }}
                  style={{
                    height: Math.max(26, tokens.controlHeights.sm - 4),
                    paddingInline: tokens.spacing["2"] ?? 8,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor: facetBg,
                    boxShadow: facetShadow,
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-facet-${facet.id}` : undefined
                  }
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(
                        isSelected
                          ? config.typography.weights.semibold
                          : config.typography.weights.medium,
                      ),
                      color: isSelected
                        ? schemeTokens.ramps.brand.step11
                        : schemeTokens.foregroundMuted,
                    }}
                  >
                    {facet.label}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </Box>

          <Box
            role="group"
            style={{
              display: "inline-flex",
              flexDirection: "row",
              gap: 2,
              padding: 2,
              borderRadius: tokens.radii.md,
              backgroundColor: schemeTokens.ramps.neutral.step2,
            }}
          >
            {OPERATORS.map((op) => {
              const isSelected = op === selectedOperator;
              const controlKey = `op-${op}`;
              let opBg = "transparent";
              if (isSelected) {
                opBg = schemeTokens.ramps.brand.step9;
              } else if (hoveredControlKey === controlKey) {
                opBg = schemeTokens.ramps.neutral.step3;
              }
              return (
                <PressablePrimitive
                  ariaPressed={isSelected}
                  key={op}
                  onBlur={() => {
                    setFocusedControlKey((prev) => (prev === controlKey ? null : prev));
                  }}
                  onFocus={() => {
                    focusControl(controlKey);
                  }}
                  onHoverIn={() => {
                    setHoveredControlKey(controlKey);
                  }}
                  onHoverOut={() => {
                    setHoveredControlKey((prev) => (prev === controlKey ? null : prev));
                  }}
                  onPress={() => {
                    setSelectedOperator(op);
                    setOptionPickerOpen(false);
                  }}
                  style={{
                    height: Math.max(26, tokens.controlHeights.sm - 4),
                    paddingInline: tokens.spacing["2"] ?? 8,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor: opBg,
                    boxShadow: focusedControlKey === controlKey ? focusRingShadow : undefined,
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-op-${op}` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.medium),
                      color: isSelected
                        ? schemeTokens.ramps.brand.onSolid
                        : schemeTokens.foreground,
                    }}
                  >
                    {op}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </Box>

          {activeFacetOptions !== undefined &&
          activeFacetOptions.length > 0 &&
          selectedOperator !== "between" ? (
            <Box
              onKeyDown={(event) => {
                if (event.key === "Escape" && optionPickerOpen) {
                  event.preventDefault();
                  event.stopPropagation();
                  setOptionPickerOpen(false);
                  focusDomElement(optionTriggerRef.current);
                }
              }}
              style={{ position: "relative" }}
            >
              <PressablePrimitive
                ariaExpanded={optionPickerOpen}
                ariaHasPopup="listbox"
                ariaLabel="Filter value"
                onPress={() => {
                  setOptionPickerOpen((prev) => !prev);
                }}
                ref={(el) => {
                  optionTriggerRef.current = el;
                }}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: tokens.spacing["2"] ?? 8,
                  height: tokens.controlHeights.sm,
                  minWidth: 120,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  borderRadius: tokens.radii.md,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.borderStrong,
                  backgroundColor: schemeTokens.canvas,
                  color: schemeTokens.foreground,
                  boxSizing: "border-box",
                }}
                testId={props.testId !== undefined ? `${props.testId}-value` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    color:
                      draftValue.length > 0
                        ? schemeTokens.foreground
                        : schemeTokens.foregroundMuted,
                  }}
                >
                  {draftValue.length > 0 ? draftValue : "Select value…"}
                </TextPrimitive>
                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: optionPickerOpen ? "rotate(180deg)" : "rotate(0deg)",
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                >
                  <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size={12} />
                </Box>
              </PressablePrimitive>

              {optionPickerPresence.isMounted ? (
                <Box
                  ariaLabel="Filter value options"
                  role="listbox"
                  style={{
                    position: "absolute",
                    top: "100%",
                    insetInlineStart: 0,
                    marginTop: 4,
                    minWidth: "100%",
                    zIndex: config.layout.zIndex.dropdown,
                    transformOrigin: isRtl ? "top right" : "top left",
                    pointerEvents: optionPickerPresence.phase === "exiting" ? "none" : undefined,
                    animation: (() => {
                      if (reducedMotion) {
                        return undefined;
                      }
                      if (optionPickerPresence.phase === "exiting") {
                        return "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards";
                      }
                      return "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
                    })(),
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-value-listbox` : undefined}
                >
                  <SurfaceFrame
                    emphasis="outline"
                    padding={0}
                    radius={tokens.radii.md}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      paddingBlock: tokens.spacing["1"] ?? 4,
                      boxSizing: "border-box",
                      width: "100%",
                    }}
                    tier="overlay"
                    tone="neutral"
                  >
                    {activeFacetOptions.map((option) => {
                      const isOptionSelected = draftValue === option;
                      return (
                        <PressablePrimitive
                          ariaSelected={isOptionSelected}
                          key={option}
                          onPress={() => {
                            setDraftValue(option);
                            setOptionPickerOpen(false);
                            focusDomElement(optionTriggerRef.current);
                          }}
                          role="option"
                          style={{
                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            paddingInline: tokens.spacing["2"] ?? 8,
                            paddingBlock: tokens.spacing["1.5"] ?? 6,
                            borderWidth: 0,
                            backgroundColor: isOptionSelected
                              ? schemeTokens.ramps.brand.step3
                              : "transparent",
                            cursor: "pointer",
                          }}
                          testId={
                            props.testId !== undefined
                              ? `${props.testId}-value-option-${option}`
                              : undefined
                          }
                          type="button"
                        >
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily:
                                config.typography.fontFamily[config.typography.roles.ui].join(", "),
                              fontSize: tokens.typography.sm.fontSize,
                              color: isOptionSelected
                                ? schemeTokens.ramps.brand.step11
                                : schemeTokens.foreground,
                            }}
                          >
                            {option}
                          </TextPrimitive>
                        </PressablePrimitive>
                      );
                    })}
                  </SurfaceFrame>
                </Box>
              ) : null}
            </Box>
          ) : (
            <TextInputPrimitive
              ariaLabel="Filter value"
              onChangeText={setDraftValue}
              onSubmit={handleAddFilter}
              placeholder={selectedOperator === "between" ? "From…" : "Value…"}
              style={{
                height: tokens.controlHeights.sm,
                width: 120,
                paddingInline: tokens.spacing["2"] ?? 8,
                borderRadius: tokens.radii.md,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderStrong,
                backgroundColor: schemeTokens.canvas,
                color: schemeTokens.foreground,
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                boxSizing: "border-box",
              }}
              testId={props.testId !== undefined ? `${props.testId}-value` : undefined}
              value={draftValue}
            />
          )}

          {selectedOperator === "between" ? (
            <TextInputPrimitive
              ariaLabel="Filter range end value"
              onChangeText={setDraftValueTo}
              onSubmit={handleAddFilter}
              placeholder="To…"
              style={{
                height: tokens.controlHeights.sm,
                width: 120,
                paddingInline: tokens.spacing["2"] ?? 8,
                borderRadius: tokens.radii.md,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderStrong,
                backgroundColor: schemeTokens.canvas,
                color: schemeTokens.foreground,
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                boxSizing: "border-box",
              }}
              testId={props.testId !== undefined ? `${props.testId}-value-to` : undefined}
              value={draftValueTo}
            />
          ) : null}

          <PressablePrimitive
            ariaLabel="Add filter"
            onBlur={() => {
              setFocusedControlKey((prev) => (prev === "add" ? null : prev));
            }}
            onFocus={() => {
              focusControl("add");
            }}
            onHoverIn={() => {
              setHoveredControlKey("add");
            }}
            onHoverOut={() => {
              setHoveredControlKey((prev) => (prev === "add" ? null : prev));
            }}
            onPress={handleAddFilter}
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1"] ?? 4,
              height: tokens.controlHeights.sm,
              paddingInline: tokens.spacing["2.5"] ?? 10,
              borderRadius: tokens.radii.md,
              borderWidth: 0,
              outlineStyle: "none",
              backgroundColor:
                hoveredControlKey === "add"
                  ? schemeTokens.ramps.brand.step10
                  : schemeTokens.ramps.brand.step9,
              boxShadow: focusedControlKey === "add" ? focusRingShadow : undefined,
              color: schemeTokens.ramps.brand.onSolid,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-add` : undefined}
            type="button"
          >
            <Icon color={schemeTokens.ramps.brand.onSolid} name="plus-lg" size={12} />
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.ramps.brand.onSolid,
              }}
            >
              Add
            </TextPrimitive>
          </PressablePrimitive>
        </Box>
      ) : null}

      {activeFilters.length > 0 ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: tokens.spacing["1.5"] ?? 6,
          }}
          testId={props.testId !== undefined ? `${props.testId}-chips` : undefined}
        >
          {activeFilters.map((filter) => {
            const label = facetLabelById.get(filter.facetId) ?? filter.facetId;
            const summary =
              filter.operator === "between" && filter.valueTo !== undefined
                ? `${label} ${filter.operator} ${filter.value}–${filter.valueTo}`
                : `${label} ${filter.operator} ${filter.value}`;

            return (
              <SurfaceFrame
                as="span"
                emphasis="soft"
                key={filter.id}
                padding={0}
                radius={tokens.radii.full}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["1.5"] ?? 6,
                  paddingInline: tokens.spacing["2.5"] ?? 10,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  animation: reducedMotion
                    ? undefined
                    : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
                testID={
                  props.testId !== undefined ? `${props.testId}-chip-${filter.id}` : undefined
                }
                tier="base"
                tone="brand"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.ramps.brand.step11,
                  }}
                >
                  {summary}
                </TextPrimitive>
                <PressablePrimitive
                  ariaLabel={`Remove filter ${summary}`}
                  onBlur={() => {
                    setFocusedControlKey((prev) => (prev === `remove-${filter.id}` ? null : prev));
                  }}
                  onFocus={() => {
                    focusControl(`remove-${filter.id}`);
                  }}
                  onHoverIn={() => {
                    setHoveredControlKey(`remove-${filter.id}`);
                  }}
                  onHoverOut={() => {
                    setHoveredControlKey((prev) => (prev === `remove-${filter.id}` ? null : prev));
                  }}
                  onPress={() => {
                    handleRemoveFilter(filter.id);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 18,
                    height: 18,
                    borderRadius: tokens.radii.full,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor:
                      hoveredControlKey === `remove-${filter.id}`
                        ? schemeTokens.ramps.brand.step4
                        : "transparent",
                    boxShadow:
                      focusedControlKey === `remove-${filter.id}` ? focusRingShadow : undefined,
                    padding: 0,
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-remove-${filter.id}` : undefined
                  }
                  type="button"
                >
                  <Icon color={schemeTokens.ramps.brand.step11} name="x-lg" size={12} />
                </PressablePrimitive>
              </SurfaceFrame>
            );
          })}
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
