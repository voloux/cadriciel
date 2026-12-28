import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { composeRefs, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  DomInteractionController,
  FontWeightStyleResolver,
  PillRadiusResolver,
  SegmentedStyleResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
  literalTextInput,
} from "../../../shared/index.js";
import { FormFieldContext } from "../../form-field/index.js";
import { Select } from "../../select/index.js";
import { TextField } from "../../text-field/index.js";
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
  const { messages } = useVolouxMessages();
  const schemeTokens = tokens[scheme];
  const haptics = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const segmented = SegmentedStyleResolver.resolve({ tokens, schemeTokens, reducedMotion });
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
  const rootRef = useRef<unknown>(null);
  const assignRootRef = useMemo(() => composeRefs(rootRef, props.ref), [props.ref]);
  useFocusRecovery(rootRef);
  const savedViewsContainerRef = useRef<unknown>(null);
  const savedViewRefs = useRef<Map<string, unknown>>(new Map());

  const { activeViewId, savedViews, activeFilters, onChange, onSearchChange, onSelectView } = props;
  useEffect(() => {
    const next =
      activeViewId !== undefined ? (savedViewRefs.current.get(activeViewId) ?? null) : null;
    setActiveViewElement((previous: unknown) => (previous === next ? previous : next));
  }, [activeViewId, savedViews]);

  const savedViewIndicator = useSlidingIndicator({
    containerRef: savedViewsContainerRef,
    activeElement: activeViewElement,
    reducedMotion,
  });

  const selectedFacet = controller.getSelectedFacet();
  const effectiveFacetId = selectedFacet?.id ?? "";
  const listedOptions = controller.getListedOptions();
  const shownDraftValue = controller.getShownDraftValue();

  const handleAddFilter = useCallback((): void => {
    controller.addFilter(activeFilters, onChange, haptics.trigger);
  }, [controller, activeFilters, onChange, haptics.trigger]);

  const chipRadius = PillRadiusResolver.resolveChip(tokens);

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

  const hasSavedViews = props.savedViews !== undefined && props.savedViews.length > 0;
  const hasTopRow = onSearchChange !== undefined || hasSavedViews || hasActiveState;

  const containerStyle = useMemo(
    () => FilterBarStyleResolver.resolveContainerStyle({ tokens, style: props.style }),
    [tokens, props.style],
  );

  // The search box and the filter fields are not the control of a field around the bar.
  return (
    <FormFieldContext value={undefined}>
      <SurfaceFrame
        ariaLabel={props.ariaLabel ?? "Filter toolbar"}
        emphasis="soft"
        id={props.id}
        padding={tokens.spacing["3"] ?? 12}
        radius={tokens.radii.lg}
        ref={assignRootRef}
        role="toolbar"
        style={containerStyle}
        testID={props.testId}
        tier="raised"
        tone="neutral"
      >
        {hasTopRow ? (
          <Box
            onKeyDown={DomInteractionController.keepEnter}
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
            }}
          >
            {onSearchChange !== undefined ? (
              <TextField
                {...literalTextInput}
                ariaLabel="Search filters"
                enterKeyHint="search"
                inputType="search"
                onChange={onSearchChange}
                placeholder={props.searchPlaceholder ?? messages.searchPlaceholder}
                prefix={<Icon name="search" size="sm" />}
                size="sm"
                style={{ width: TextScaleResolver.resolveRoom(tokens, 200) }}
                testId={props.testId !== undefined ? `${props.testId}-search` : undefined}
                value={props.searchQuery ?? ""}
              />
            ) : null}

            {props.savedViews !== undefined && hasSavedViews ? (
              <Box
                ref={(el) => {
                  savedViewsContainerRef.current = el;
                }}
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "row",
                  flexWrap: "wrap",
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
                      borderRadius: chipRadius,
                      ...BorderStyleResolver.resolve(
                        tokens,
                        schemeTokens,
                        schemeTokens.ramps.brand.step9,
                      ),
                      backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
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
                  const indicatorCoversView =
                    activeViewElement !== null && savedViewIndicator.ready;
                  let viewBorderColor = schemeTokens.borderSubtle;
                  let viewBgColor = schemeTokens.canvas;
                  if (isActive) {
                    viewBorderColor = indicatorCoversView
                      ? "transparent"
                      : schemeTokens.ramps.brand.step9;
                    viewBgColor = indicatorCoversView
                      ? "transparent"
                      : TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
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
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        height: tokens.controlHeights.sm,
                        maxWidth: "100%",
                        boxSizing: "border-box",
                        paddingInline: tokens.spacing["2.5"] ?? 10,
                        borderRadius: chipRadius,
                        ...BorderStyleResolver.resolve(tokens, schemeTokens, viewBorderColor),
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
                        numberOfLines={1}
                        style={{
                          fontFamily,
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                          fontWeight: FontWeightStyleResolver.resolve(
                            config.typography.weights.medium,
                          ),
                          color: isActive
                            ? schemeTokens.ramps.brand.step11
                            : schemeTokens.foreground,
                          ...UiLabelStyleResolver.resolveButton(config),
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
                  display: "inline-flex",
                  alignItems: "center",
                  marginInlineStart: "auto",
                  height: tokens.controlHeights.sm,
                  paddingInline: tokens.spacing["2.5"] ?? 10,
                  borderRadius: ButtonRadiusResolver.resolve(tokens),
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
                    whiteSpace: "nowrap",
                    ...UiLabelStyleResolver.resolveButton(config),
                  }}
                >
                  Reset filters
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
          </Box>
        ) : null}

        {props.facets.length > 0 ? (
          <Box
            onKeyDown={DomInteractionController.keepEnter}
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: tokens.spacing["2"] ?? 8,
              paddingTop: hasTopRow ? (tokens.spacing["2"] ?? 8) : 0,
              borderWidth: 0,
              borderStyle: "solid",
              borderTopWidth: hasTopRow ? BorderStyleResolver.resolveWidth(tokens) : 0,
              borderTopColor: schemeTokens.borderSubtle,
            }}
          >
            <Box style={segmented.trackStyle}>
              {props.facets.map((facet) => {
                const isSelected = facet.id === effectiveFacetId;
                const controlKey = `facet-${facet.id}`;
                return (
                  <PressablePrimitive
                    ariaPressed={isSelected}
                    key={facet.id}
                    onBlur={() => {
                      controller.handleBlurControl(controlKey);
                    }}
                    onFocus={() => {
                      controller.handleFocusControl(
                        controlKey,
                        focusModality.shouldShowFocusRing(),
                      );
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
                      ...segmented.resolveSegmentStyle({
                        selected: isSelected,
                        hovered: state.hoveredControlKey === controlKey,
                        focusRingShadow:
                          state.focusedControlKey === controlKey ? focusRingShadow : undefined,
                      }),
                      outlineStyle: "none",
                    }}
                    testId={
                      props.testId !== undefined ? `${props.testId}-facet-${facet.id}` : undefined
                    }
                    type="button"
                  >
                    <TextPrimitive as="span" style={segmented.resolveSegmentTextStyle(isSelected)}>
                      {facet.label}
                    </TextPrimitive>
                  </PressablePrimitive>
                );
              })}
            </Box>

            <Box role="group" style={segmented.trackStyle}>
              {FILTER_OPERATORS.map((op) => {
                const isSelected = op === state.selectedOperator;
                const controlKey = `op-${op}`;
                return (
                  <PressablePrimitive
                    ariaPressed={isSelected}
                    key={op}
                    onBlur={() => {
                      controller.handleBlurControl(controlKey);
                    }}
                    onFocus={() => {
                      controller.handleFocusControl(
                        controlKey,
                        focusModality.shouldShowFocusRing(),
                      );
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
                      ...segmented.resolveSegmentStyle({
                        selected: isSelected,
                        hovered: state.hoveredControlKey === controlKey,
                        focusRingShadow:
                          state.focusedControlKey === controlKey ? focusRingShadow : undefined,
                      }),
                      outlineStyle: "none",
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-op-${op}` : undefined}
                    type="button"
                  >
                    <TextPrimitive as="span" style={segmented.resolveSegmentTextStyle(isSelected)}>
                      {op}
                    </TextPrimitive>
                  </PressablePrimitive>
                );
              })}
            </Box>

            {listedOptions.length > 0 ? (
              <Select
                ariaLabel="Filter value"
                key={effectiveFacetId}
                onChange={(next) => {
                  controller.setDraftValue(next);
                }}
                options={listedOptions.map((option) => ({ label: option, value: option }))}
                placeholder="Select value…"
                size="sm"
                style={{ minWidth: TextScaleResolver.resolveRoom(tokens, 140) }}
                testId={props.testId !== undefined ? `${props.testId}-value` : undefined}
                value={shownDraftValue}
              />
            ) : (
              <TextField
                {...literalTextInput}
                ariaLabel="Filter value"
                enterKeyHint="done"
                onChange={(next) => {
                  controller.setDraftValue(next);
                }}
                onSubmit={handleAddFilter}
                placeholder={state.selectedOperator === "between" ? "From…" : "Value…"}
                size="sm"
                style={{ width: TextScaleResolver.resolveRoom(tokens, 120) }}
                testId={props.testId !== undefined ? `${props.testId}-value` : undefined}
                value={shownDraftValue}
              />
            )}

            {state.selectedOperator === "between" ? (
              <TextField
                {...literalTextInput}
                ariaLabel="Filter range end value"
                enterKeyHint="done"
                onChange={(next) => {
                  controller.setDraftValueTo(next);
                }}
                onSubmit={handleAddFilter}
                placeholder="To…"
                size="sm"
                style={{ width: TextScaleResolver.resolveRoom(tokens, 120) }}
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
                borderRadius: ButtonRadiusResolver.resolve(tokens),
                ...BorderStyleResolver.resolveSolid(tokens, schemeTokens),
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
              <Icon color={schemeTokens.ramps.brand.onSolid} name="plus-lg" size="xs" />
              <TextPrimitive
                as="span"
                style={{
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                  color: schemeTokens.ramps.brand.onSolid,
                  ...UiLabelStyleResolver.resolveButton(config),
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
                  radius={chipRadius}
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
                    expandHitTarget="end"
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
                      width: TextScaleResolver.resolveRoom(tokens, 18),
                      height: TextScaleResolver.resolveRoom(tokens, 18),
                      borderRadius: chipRadius === 0 ? 0 : tokens.radii.full,
                      borderWidth: 0,
                      outlineStyle: "none",
                      backgroundColor:
                        state.hoveredControlKey === removeKey
                          ? TonalFillResolver.resolve(schemeTokens, "medium", "brand")
                          : "transparent",
                      boxShadow:
                        state.focusedControlKey === removeKey ? focusRingShadow : undefined,
                      padding: 0,
                    }}
                    testId={
                      props.testId !== undefined ? `${props.testId}-remove-${filter.id}` : undefined
                    }
                    type="button"
                  >
                    <Icon color={schemeTokens.ramps.brand.step11} name="x-lg" size="xs" />
                  </PressablePrimitive>
                </SurfaceFrame>
              );
            })}
          </Box>
        ) : null}
      </SurfaceFrame>
    </FormFieldContext>
  );
}
