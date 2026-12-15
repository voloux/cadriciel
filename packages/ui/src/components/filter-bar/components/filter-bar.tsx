import { useCallback, useMemo, useRef, useState } from "react";

import { useHaptics, usePresence, useReducedMotion, useSlidingIndicator } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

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
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [selectedFacetId, setSelectedFacetId] = useState<string>(props.facets[0]?.id ?? "");
  const [selectedOperator, setSelectedOperator] = useState<FilterOperator>("is");
  const [draftValue, setDraftValue] = useState("");
  const [draftValueTo, setDraftValueTo] = useState("");
  const [optionPickerOpen, setOptionPickerOpen] = useState(false);
  const [activeViewElement, setActiveViewElement] = useState<unknown>(null);
  const filterIdCounterRef = useRef(0);
  const savedViewsContainerRef = useRef<unknown>(null);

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
    filterIdCounterRef.current += 1;
    const nextFilter: ActiveFilter = {
      id: `${effectiveFacetId}-${selectedOperator}-${trimmed}-${String(filterIdCounterRef.current)}`,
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
      role="toolbar"
      style={containerStyle}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      <Box
        ariaLabel={props.ariaLabel ?? "Filter toolbar"}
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
              minWidth: 180,
            }}
          >
            <StructuralIcon color={schemeTokens.foregroundMuted} name="search" size={14} />
            <TextInputPrimitive
              ariaLabel="Search filters"
              inputType="search"
              onChangeText={onSearchChange}
              placeholder={props.searchPlaceholder ?? "Search…"}
              style={{
                flex: 1,
                borderWidth: 0,
                backgroundColor: "transparent",
                color: schemeTokens.foreground,
                fontFamily: config.typography.fontFamily.sans.join(", "),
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
            {savedViewIndicator.ready && savedViewIndicator.rect !== null ? (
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
              let viewBorderColor = schemeTokens.borderSubtle;
              let viewBgColor = schemeTokens.canvas;
              if (isActive) {
                viewBorderColor = savedViewIndicator.ready
                  ? "transparent"
                  : schemeTokens.ramps.brand.step9;
                viewBgColor = savedViewIndicator.ready
                  ? "transparent"
                  : schemeTokens.ramps.brand.step3;
              }
              return (
                <PressablePrimitive
                  ariaPressed={isActive}
                  key={view.id}
                  onPress={() => {
                    handleSelectView(view);
                  }}
                  ref={(el) => {
                    if (isActive && el !== activeViewElement) {
                      setActiveViewElement(el);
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
                      fontFamily: config.typography.fontFamily.sans.join(", "),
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
            onPress={handleReset}
            style={{
              marginLeft: "auto",
              height: tokens.controlHeights.sm,
              paddingInline: tokens.spacing["2.5"] ?? 10,
              borderRadius: tokens.radii.md,
              borderWidth: 0,
              backgroundColor: "transparent",
              color: schemeTokens.ramps.danger.step11,
            }}
            testId={props.testId !== undefined ? `${props.testId}-reset` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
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
          }}
        >
          <Box style={{ display: "flex", flexDirection: "row", gap: tokens.spacing["1"] ?? 4 }}>
            {props.facets.map((facet) => {
              const isSelected = facet.id === effectiveFacetId;
              return (
                <PressablePrimitive
                  ariaPressed={isSelected}
                  key={facet.id}
                  onPress={() => {
                    setSelectedFacetId(facet.id);
                    setOptionPickerOpen(false);
                  }}
                  style={{
                    height: tokens.controlHeights.sm,
                    paddingInline: tokens.spacing["2"] ?? 8,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: isSelected
                      ? schemeTokens.ramps.brand.step9
                      : schemeTokens.borderSubtle,
                    backgroundColor: isSelected
                      ? schemeTokens.ramps.brand.step3
                      : schemeTokens.canvas,
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-facet-${facet.id}` : undefined
                  }
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.sans.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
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
            style={{ display: "flex", flexDirection: "row", gap: tokens.spacing["1"] ?? 4 }}
          >
            {OPERATORS.map((op) => {
              const isSelected = op === selectedOperator;
              return (
                <PressablePrimitive
                  ariaPressed={isSelected}
                  key={op}
                  onPress={() => {
                    setSelectedOperator(op);
                  }}
                  style={{
                    height: tokens.controlHeights.sm,
                    paddingInline: tokens.spacing["2"] ?? 8,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: isSelected
                      ? schemeTokens.ramps.brand.step9
                      : schemeTokens.borderSubtle,
                    backgroundColor: isSelected
                      ? schemeTokens.ramps.brand.step9
                      : schemeTokens.canvas,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-op-${op}` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.sans.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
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
            <Box style={{ position: "relative" }}>
              <PressablePrimitive
                ariaExpanded={optionPickerOpen}
                ariaHasPopup="listbox"
                ariaLabel="Filter value"
                onPress={() => {
                  setOptionPickerOpen((prev) => !prev);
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
                    fontFamily: config.typography.fontFamily.sans.join(", "),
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
                  <StructuralIcon
                    color={schemeTokens.foregroundMuted}
                    name="chevron-down"
                    size={12}
                  />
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
                    zIndex: 10,
                    display: "flex",
                    flexDirection: "column",
                    borderRadius: tokens.radii.md,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: schemeTokens.borderStrong,
                    backgroundColor: schemeTokens.canvas,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    boxSizing: "border-box",
                    transformOrigin: "top left",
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
                  {activeFacetOptions.map((option) => {
                    const isOptionSelected = draftValue === option;
                    return (
                      <PressablePrimitive
                        ariaSelected={isOptionSelected}
                        key={option}
                        onPress={() => {
                          setDraftValue(option);
                          setOptionPickerOpen(false);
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
                            fontFamily: config.typography.fontFamily.sans.join(", "),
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
                fontFamily: config.typography.fontFamily.sans.join(", "),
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
                fontFamily: config.typography.fontFamily.sans.join(", "),
                fontSize: tokens.typography.sm.fontSize,
                boxSizing: "border-box",
              }}
              testId={props.testId !== undefined ? `${props.testId}-value-to` : undefined}
              value={draftValueTo}
            />
          ) : null}

          <PressablePrimitive
            ariaLabel="Add filter"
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
              backgroundColor: schemeTokens.ramps.brand.step9,
              color: schemeTokens.ramps.brand.onSolid,
            }}
            testId={props.testId !== undefined ? `${props.testId}-add` : undefined}
            type="button"
          >
            <StructuralIcon color={schemeTokens.ramps.brand.onSolid} name="plus" size={12} />
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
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
              <Box
                key={filter.id}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["1.5"] ?? 6,
                  paddingInline: tokens.spacing["2.5"] ?? 10,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.ramps.brand.step3,
                  animation: reducedMotion
                    ? undefined
                    : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-chip-${filter.id}` : undefined
                }
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.ramps.brand.step11,
                  }}
                >
                  {summary}
                </TextPrimitive>
                <PressablePrimitive
                  ariaLabel={`Remove filter ${summary}`}
                  onPress={() => {
                    handleRemoveFilter(filter.id);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    padding: 0,
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-remove-${filter.id}` : undefined
                  }
                  type="button"
                >
                  <StructuralIcon color={schemeTokens.ramps.brand.step11} name="close" size={12} />
                </PressablePrimitive>
              </Box>
            );
          })}
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
