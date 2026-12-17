import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { usePresence, useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { FontWeightStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";
import { FILTER_OPERATORS } from "../constants/filter_operators.js";
import { FilterBarController } from "../controllers/filter_bar_controller.js";
import { FilterBarStyleResolver } from "../styles/filter_bar_style_resolver.js";

import type { ReactElement } from "react";

import type { FilterBarProps } from "../types/filter_bar_props.js";
import type { FilterBarState } from "../types/filter_bar_state.js";

export function FilterBar(props: FilterBarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const [state, controller] = useMvcController<FilterBarState, FilterBarController>(
    () => new FilterBarController({ facets: props.facets }),
    (ctrl) => {
      ctrl.syncFacets(props.facets);
    },
  );

  const [activeViewElement, setActiveViewElement] = useState<unknown>(null);
  const savedViewsContainerRef = useRef<unknown>(null);
  const savedViewRefs = useRef<Map<string, unknown>>(new Map());
  const optionTriggerRef = useRef<unknown>(null);

  const { activeViewId, savedViews, activeFilters, onChange, onSearchChange, onSelectView } = props;
  useEffect(() => {
    const next =
      activeViewId !== undefined ? (savedViewRefs.current.get(activeViewId) ?? null) : null;
    setActiveViewElement((previous: unknown) => (previous === next ? previous : next));
  }, [activeViewId, savedViews]);

  const optionPickerPresence = usePresence(state.optionPickerOpen, { reducedMotion });
  const savedViewIndicator = useSlidingIndicator({
    containerRef: savedViewsContainerRef,
    activeElement: activeViewElement,
    reducedMotion,
  });

  const selectedFacet = controller.getSelectedFacet();
  const effectiveFacetId = selectedFacet?.id ?? "";
  const activeFacetOptions = selectedFacet?.options;

  const handleAddFilter = useCallback((): void => {
    controller.addFilter(activeFilters, onChange, haptics.trigger);
  }, [controller, activeFilters, onChange, haptics.trigger]);

  const handleReset = useCallback((): void => {
    controller.resetFilters(onChange, onSearchChange, haptics.trigger);
  }, [controller, onChange, onSearchChange, haptics.trigger]);

  const facetLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const facet of props.facets) {
      map.set(facet.id, facet.label);
    }
    return map;
  }, [props.facets]);

  const hasActiveState =
    activeFilters.length > 0 || (props.searchQuery !== undefined && props.searchQuery.length > 0);

  const containerStyle = useMemo(
    () => FilterBarStyleResolver.resolveContainerStyle({ tokens, style: props.style }),
    [tokens, props.style],
  );

  return (
    <SurfaceFrame
      ariaLabel={props.ariaLabel ?? "Filter toolbar"}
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
              boxShadow: state.searchFocused ? focusRingShadow : undefined,
              minWidth: 180,
            }}
          >
            <Icon color={schemeTokens.foregroundMuted} name="search" size={14} />
            <TextInputPrimitive
              ariaLabel="Search filters"
              inputType="search"
              onBlur={() => {
                controller.setSearchFocused(false);
              }}
              onChangeText={onSearchChange}
              onFocus={() => {
                controller.setSearchFocused(true);
              }}
              placeholder={props.searchPlaceholder ?? "Search…"}
              style={{
                flex: 1,
                borderWidth: 0,
                backgroundColor: "transparent",
                color: schemeTokens.foreground,
                fontFamily,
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
                    controller.selectView(view, onChange, onSelectView, haptics.trigger);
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
                      fontFamily,
                      fontSize: tokens.typography.xs.fontSize,
                      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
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
              controller.handleBlurControl("reset");
            }}
            onFocus={() => {
              controller.handleFocusControl("reset", focusModality.shouldShowFocusRing());
            }}
            onHoverIn={() => {
              controller.handleHoverInControl("reset");
            }}
            onHoverOut={() => {
              controller.handleHoverOutControl("reset");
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
                state.hoveredControlKey === "reset"
                  ? schemeTokens.ramps.danger.step3
                  : "transparent",
              boxShadow: state.focusedControlKey === "reset" ? focusRingShadow : undefined,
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
                fontFamily,
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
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
              } else if (state.hoveredControlKey === controlKey) {
                facetBg = schemeTokens.ramps.neutral.step3;
              }
              let facetShadow: string | undefined;
              if (state.focusedControlKey === controlKey) {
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
                    controller.handleBlurControl(controlKey);
                  }}
                  onFocus={() => {
                    controller.handleFocusControl(controlKey, focusModality.shouldShowFocusRing());
                  }}
                  onHoverIn={() => {
                    controller.handleHoverInControl(controlKey);
                  }}
                  onHoverOut={() => {
                    controller.handleHoverOutControl(controlKey);
                  }}
                  onPress={() => {
                    controller.selectFacet(facet.id);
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
                      fontFamily,
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: FontWeightStyleResolver.resolve(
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
            {FILTER_OPERATORS.map((op) => {
              const isSelected = op === state.selectedOperator;
              const controlKey = `op-${op}`;
              let opBg = "transparent";
              if (isSelected) {
                opBg = schemeTokens.ramps.brand.step9;
              } else if (state.hoveredControlKey === controlKey) {
                opBg = schemeTokens.ramps.neutral.step3;
              }
              return (
                <PressablePrimitive
                  ariaPressed={isSelected}
                  key={op}
                  onBlur={() => {
                    controller.handleBlurControl(controlKey);
                  }}
                  onFocus={() => {
                    controller.handleFocusControl(controlKey, focusModality.shouldShowFocusRing());
                  }}
                  onHoverIn={() => {
                    controller.handleHoverInControl(controlKey);
                  }}
                  onHoverOut={() => {
                    controller.handleHoverOutControl(controlKey);
                  }}
                  onPress={() => {
                    controller.selectOperator(op);
                  }}
                  style={{
                    height: Math.max(26, tokens.controlHeights.sm - 4),
                    paddingInline: tokens.spacing["2"] ?? 8,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor: opBg,
                    boxShadow: state.focusedControlKey === controlKey ? focusRingShadow : undefined,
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
                      fontFamily,
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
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
          state.selectedOperator !== "between" ? (
            <Box
              onKeyDown={(event) => {
                controller.handleOptionPickerEscape(event, optionTriggerRef.current);
              }}
              style={{ position: "relative" }}
            >
              <PressablePrimitive
                ariaExpanded={state.optionPickerOpen}
                ariaHasPopup="listbox"
                ariaLabel="Filter value"
                onPress={() => {
                  controller.toggleOptionPicker();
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
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    color:
                      state.draftValue.length > 0
                        ? schemeTokens.foreground
                        : schemeTokens.foregroundMuted,
                  }}
                >
                  {state.draftValue.length > 0 ? state.draftValue : "Select value…"}
                </TextPrimitive>
                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: state.optionPickerOpen ? "rotate(180deg)" : "rotate(0deg)",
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
                    animation: FilterBarStyleResolver.resolveOptionPickerAnimation(
                      reducedMotion,
                      optionPickerPresence.phase,
                    ),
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
                      const isOptionSelected = state.draftValue === option;
                      return (
                        <PressablePrimitive
                          ariaSelected={isOptionSelected}
                          key={option}
                          onPress={() => {
                            controller.selectOptionValue(option, optionTriggerRef.current);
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
                              fontFamily,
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
              onChangeText={(next) => {
                controller.setDraftValue(next);
              }}
              onSubmit={handleAddFilter}
              placeholder={state.selectedOperator === "between" ? "From…" : "Value…"}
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
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                boxSizing: "border-box",
              }}
              testId={props.testId !== undefined ? `${props.testId}-value` : undefined}
              value={state.draftValue}
            />
          )}

          {state.selectedOperator === "between" ? (
            <TextInputPrimitive
              ariaLabel="Filter range end value"
              onChangeText={(next) => {
                controller.setDraftValueTo(next);
              }}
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
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                boxSizing: "border-box",
              }}
              testId={props.testId !== undefined ? `${props.testId}-value-to` : undefined}
              value={state.draftValueTo}
            />
          ) : null}

          <PressablePrimitive
            ariaLabel="Add filter"
            onBlur={() => {
              controller.handleBlurControl("add");
            }}
            onFocus={() => {
              controller.handleFocusControl("add", focusModality.shouldShowFocusRing());
            }}
            onHoverIn={() => {
              controller.handleHoverInControl("add");
            }}
            onHoverOut={() => {
              controller.handleHoverOutControl("add");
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
                state.hoveredControlKey === "add"
                  ? schemeTokens.ramps.brand.step10
                  : schemeTokens.ramps.brand.step9,
              boxShadow: state.focusedControlKey === "add" ? focusRingShadow : undefined,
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
                fontFamily,
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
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
            const removeKey = `remove-${filter.id}`;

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
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.ramps.brand.step11,
                  }}
                >
                  {summary}
                </TextPrimitive>
                <PressablePrimitive
                  ariaLabel={`Remove filter ${summary}`}
                  onBlur={() => {
                    controller.handleBlurControl(removeKey);
                  }}
                  onFocus={() => {
                    controller.handleFocusControl(removeKey, focusModality.shouldShowFocusRing());
                  }}
                  onHoverIn={() => {
                    controller.handleHoverInControl(removeKey);
                  }}
                  onHoverOut={() => {
                    controller.handleHoverOutControl(removeKey);
                  }}
                  onPress={() => {
                    controller.removeFilter(filter.id, activeFilters, onChange, haptics.trigger);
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
                      state.hoveredControlKey === removeKey
                        ? schemeTokens.ramps.brand.step4
                        : "transparent",
                    boxShadow: state.focusedControlKey === removeKey ? focusRingShadow : undefined,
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
