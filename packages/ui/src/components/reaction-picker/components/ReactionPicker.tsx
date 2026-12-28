import { useCallback, useId, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useActiveOptionScroll } from "../../../hooks/use-active-option-scroll/index.js";
import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useLongPress } from "../../../hooks/use-long-press/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  AnchoredPanel,
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FieldPressController,
  FieldReachStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  PillRadiusResolver,
  toIdPart,
  literalTextInput,
} from "../../../shared/index.js";
import { ReactionPickerController } from "../controllers/reaction_picker_controller.js";

import type { ReactElement } from "react";

import type { ReactionPickerKeyEvent } from "../types/reaction_picker_key_event.js";
import type { ReactionPickerProps } from "../types/reaction_picker_props.js";
import type { ReactionPickerState } from "../types/reaction_picker_state.js";

export function ReactionPicker(props: ReactionPickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const { direction } = useVolouxContext();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, config.defaults.input.emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis: config.defaults.input.emphasis,
    tone: "neutral",
    fill: fieldFill,
  });
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const isDisabled = props.disabled === true;
  const isControlled = props.selectedIds !== undefined;
  const maxQuickCount =
    props.maxQuickCount !== undefined && props.maxQuickCount > 0 ? props.maxQuickCount : 6;

  const panelId = useId();
  const gridId = `${panelId}-grid`;
  const containerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const gridRef = useRef<unknown>(null);
  const expandButtonRef = useRef<unknown>(null);
  const outsidePressRefs = useMemo(() => [containerRef, panelRef], []);

  const [state, controller] = useMvcController<ReactionPickerState, ReactionPickerController>(
    () =>
      new ReactionPickerController({
        reactions: props.reactions,
        selectedIds: props.selectedIds,
        defaultSelectedIds: props.defaultSelectedIds,
        controlled: isControlled,
        disabled: isDisabled,
      }),
    (instance) => {
      instance.syncOptions({
        reactions: props.reactions,
        controlled: isControlled,
        selectedIds: props.selectedIds,
        disabled: isDisabled,
        onToggleReaction: props.onToggleReaction,
        onLongPressReaction: props.onLongPressReaction,
      });
    },
  );

  const presence = usePresence(props.expandable === true && state.expanded, {
    exitDurationMs: 140,
  });
  const isExiting = presence.phase === "exiting";

  const selectedSet = useMemo(() => new Set(state.selectedIds), [state.selectedIds]);
  const quickReactions = useMemo(
    () => props.reactions.slice(0, maxQuickCount),
    [props.reactions, maxQuickCount],
  );

  const reactionLongPress = useLongPress({
    enabled: !isDisabled && props.onLongPressReaction !== undefined,
    onLongPress: () => {
      controller.triggerLongPress();
    },
  });

  const triggerSelection = useCallback((): void => {
    tactile.trigger("selection");
  }, [tactile]);

  const closePopover = useCallback((): void => {
    controller.closePopover(triggerSelection);
  }, [controller, triggerSelection]);

  useOutsidePress(outsidePressRefs, closePopover, state.expanded);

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

  const handleToggleExpand = useCallback((): void => {
    controller.handleToggleExpand(triggerSelection);
  }, [controller, triggerSelection]);

  // The tiles and their panel grow with the text.
  const textScale = Math.max(1, tokens.typography.xs.fontSize / 12);
  const tileWidth = Math.round(64 * textScale);
  const panelWidth = Math.round(260 * textScale);
  const gridGap = tokens.spacing["1.5"] ?? 6;

  const handlePopoverKeyDown = useCallback(
    (event: ReactionPickerKeyEvent): void => {
      let gridWidth = 0;
      DomInteractionController.measureElement(gridRef.current, (rect) => {
        gridWidth = rect.width;
      });
      controller.handlePopoverKeyDown(
        event,
        {
          columns: ReactionPickerController.countColumns(gridWidth, tileWidth, gridGap),
          isRtl: direction === "rtl",
          panelNode: panelRef.current,
          returnNode: expandButtonRef.current,
        },
        triggerSelection,
      );
    },
    [controller, direction, gridGap, tileWidth, triggerSelection],
  );

  const handleSearchKeyDown = useCallback(
    (event: ReactionPickerKeyEvent): void => {
      controller.handleSearchKeyDown(event, triggerSelection);
    },
    [controller, triggerSelection],
  );

  const panelPosition = useAnchoredPanel({
    anchorRef: containerRef,
    open: props.expandable === true && state.expanded,
    inert: isExiting,
    align: "start",
    offset: tokens.spacing["1.5"] ?? 6,
    maxHeight: 320,
    zIndex: config.layout.zIndex.dropdown,
  });
  const panelPadding = tokens.spacing["2.5"] ?? 10;
  const activeReaction = state.filteredGridReactions[state.activeGridIndex];
  const activeTileId =
    presence.isMounted && activeReaction !== undefined
      ? `${panelId}-${toIdPart(activeReaction.id)}`
      : undefined;
  useActiveOptionScroll({ containerRef: gridRef, activeOptionId: activeTileId });

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  let popoverAnimation: string | undefined;
  if (!reducedMotion) {
    popoverAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Reactions"}
      id={props.id}
      onKeyDown={handlePopoverKeyDown}
      ref={assignRootRef}
      role="group"
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["2"] ?? 8,
        fontFamily,
        ...props.style,
      }}
      testId={props.testId}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: tokens.spacing["1.5"] ?? 6,
        }}
      >
        {quickReactions.map((item) => {
          const isSelected = selectedSet.has(item.id);
          const count = controller.computeDisplayCount(item, isSelected);
          let pillState: "disabled" | "rest" | "selected" = isSelected ? "selected" : "rest";
          if (isDisabled) {
            pillState = "disabled";
          }

          return (
            <Box
              as="span"
              key={item.id}
              onPointerCancel={reactionLongPress.handlers.onPointerCancel}
              onPointerDown={(event) => {
                controller.prepareLongPressTarget(item.id, event);
                reactionLongPress.handlers.onPointerDown(event);
              }}
              onPointerLeave={reactionLongPress.handlers.onPointerLeave}
              onPointerMove={reactionLongPress.handlers.onPointerMove}
              onPointerUp={reactionLongPress.handlers.onPointerUp}
              style={{ display: "inline-flex" }}
            >
              <PressablePrimitive
                ariaLabel={`${item.label} (${String(count)})`}
                ariaPressed={isSelected}
                disabled={isDisabled}
                onBlur={() => {
                  controller.handleBlur(item.id);
                }}
                onFocus={() => {
                  controller.handleFocus(item.id, shouldShowFocusRing());
                }}
                onPress={() => {
                  controller.handleToggle(item.id, triggerSelection);
                }}
                style={{
                  display: "inline-flex",
                  padding: 0,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                }}
                suppressDefaultFocusRing
                testId={props.testId !== undefined ? `${props.testId}-pill-${item.id}` : undefined}
                type="button"
              >
                <SurfaceFrame
                  as="span"
                  emphasis={isSelected ? "soft" : config.defaults.input.emphasis}
                  focused={state.focusedId === item.id}
                  radius={PillRadiusResolver.resolveChip(tokens)}
                  state={pillState}
                  style={{
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["1"] ?? 4,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    paddingInline: 9,
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    animation:
                      isSelected && !reducedMotion
                        ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                  }}
                  tier="raised"
                  tone={isSelected ? "brand" : "neutral"}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                    }}
                  >
                    {item.emoji}
                  </TextPrimitive>
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: FontWeightStyleResolver.resolve(
                        isSelected
                          ? config.typography.weights.semibold
                          : config.typography.weights.medium,
                      ),
                      fontVariantNumeric: "tabular-nums",
                      color: isSelected
                        ? schemeTokens.ramps.brand.step11
                        : schemeTokens.foregroundMuted,
                    }}
                  >
                    {String(count)}
                  </TextPrimitive>
                </SurfaceFrame>
              </PressablePrimitive>
            </Box>
          );
        })}

        {props.expandable === true ? (
          <PressablePrimitive
            ariaControls={presence.isMounted ? panelId : undefined}
            ariaExpanded={state.expanded}
            ariaHasPopup="dialog"
            ariaLabel={state.expanded ? "Hide all reactions" : "Show all reactions"}
            disabled={isDisabled}
            onBlur={() => {
              controller.handleBlur("__expand__");
            }}
            onFocus={() => {
              controller.handleFocus("__expand__", shouldShowFocusRing());
            }}
            onPress={handleToggleExpand}
            ref={expandButtonRef}
            style={{
              display: "inline-flex",
              padding: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
              outline: "none",
              cursor: isDisabled ? "not-allowed" : "pointer",
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-expand` : undefined}
            type="button"
          >
            <SurfaceFrame
              as="span"
              emphasis={config.defaults.input.emphasis}
              focused={state.focusedId === "__expand__"}
              radius={PillRadiusResolver.resolveChip(tokens)}
              state={isDisabled ? "disabled" : "rest"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: TextScaleResolver.resolveRoom(tokens, 28),
                height: TextScaleResolver.resolveRoom(tokens, 28),
              }}
              tier="raised"
              tone="neutral"
            >
              <MotionView
                rotate={state.expanded ? 45 : 0}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                tier="micro"
              >
                <Icon name="plus-lg" size="sm" />
              </MotionView>
            </SurfaceFrame>
          </PressablePrimitive>
        ) : null}
      </Box>

      {presence.isMounted ? (
        <AnchoredPanel onRequestClose={closePopover} position={panelPosition}>
          <Box
            ariaLabel={props.ariaLabel ?? "Reactions"}
            id={panelId}
            ref={panelRef}
            role="dialog"
            style={{ fontFamily }}
          >
            <SurfaceFrame
              emphasis="soft"
              radius={ComponentTokenOverrideResolver.resolveRadius(
                tokens,
                "popoverRadius",
                tokens.radii.lg,
              )}
              style={{
                width: panelWidth,
                maxWidth: "100%",
                maxHeight: panelPosition.maxHeight,
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                gap: tokens.spacing["2"] ?? 8,
                padding: panelPadding,
                transformOrigin: panelPosition.transformOrigin,
                animation: popoverAnimation,
              }}
              tier="floating"
              tone="neutral"
            >
              <SurfaceFrame
                emphasis={config.defaults.input.emphasis}
                fill={fieldFill}
                radius={InputSurfaceStyleResolver.resolvePartRadius(tokens, "sm")}
                ref={FieldPressController.observe}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  flexShrink: 0,
                  gap: tokens.spacing["1.5"] ?? 6,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  cursor: isDisabled ? undefined : "text",
                  ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
                    emphasis: config.defaults.input.emphasis,
                    state: isDisabled ? "disabled" : "rest",
                    invalid: false,
                    borderless: false,
                  }),
                }}
                tier="recessed"
                tone="neutral"
              >
                <Icon color={fieldTokens.foregroundMuted} name="search" size="sm" />
                <TextInputPrimitive
                  {...literalTextInput}
                  ariaActiveDescendant={activeTileId}
                  ariaControls={gridId}
                  ariaLabel="Search reactions"
                  disabled={isDisabled}
                  enterKeyHint="done"
                  onChangeText={(nextText) => {
                    controller.setSearchQuery(nextText);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={props.searchPlaceholder ?? "Search reactions..."}
                  style={{
                    flex: 1,
                    width: "100%",
                    minWidth: 0,
                    borderWidth: 0,
                    outline: "none",
                    backgroundColor: "transparent",
                    color: fieldTokens.foreground,
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    paddingBlock: tokens.spacing["1.5"] ?? 6,
                    ...FieldReachStyleResolver.resolve({ end: tokens.spacing["2"] ?? 8, own: 2 }),
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-search` : undefined}
                  value={state.searchQuery}
                />
              </SurfaceFrame>

              <Box
                id={gridId}
                ref={gridRef}
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(auto-fill, minmax(${String(tileWidth)}px, 1fr))`,
                  gap: gridGap,
                  minHeight: 0,
                  overflowY: "auto",
                }}
                testId={props.testId !== undefined ? `${props.testId}-grid` : undefined}
              >
                {state.filteredGridReactions.map((item, idx) => {
                  const isSelected = selectedSet.has(item.id);
                  const isHighlighted = idx === state.activeGridIndex;
                  let itemBg = "transparent";
                  if (isSelected) {
                    itemBg = TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
                  } else if (isHighlighted) {
                    itemBg = TonalFillResolver.resolve(schemeTokens);
                  }
                  return (
                    <Box
                      as="span"
                      key={`grid-${item.id}`}
                      onPointerCancel={reactionLongPress.handlers.onPointerCancel}
                      onPointerDown={(event) => {
                        controller.prepareLongPressTarget(item.id, event);
                        reactionLongPress.handlers.onPointerDown(event);
                      }}
                      onPointerLeave={reactionLongPress.handlers.onPointerLeave}
                      onPointerMove={reactionLongPress.handlers.onPointerMove}
                      onPointerUp={reactionLongPress.handlers.onPointerUp}
                      style={{ display: "flex", width: "100%", minWidth: 0 }}
                    >
                      <PressablePrimitive
                        ariaLabel={item.label}
                        ariaPressed={isSelected}
                        disabled={isDisabled}
                        focusRing="inside"
                        id={`${panelId}-${toIdPart(item.id)}`}
                        onHoverIn={() => {
                          controller.setActiveGridIndex(idx);
                        }}
                        onPress={() => {
                          controller.handleToggle(item.id, triggerSelection);
                        }}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: tokens.spacing["0.5"] ?? 2,
                          width: "100%",
                          paddingBlock: tokens.spacing["1.5"] ?? 6,
                          paddingInline: tokens.spacing["1"] ?? 4,
                          borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
                            tokens,
                            "popoverRadius",
                            tokens.radii.lg,
                            panelPadding,
                          ),
                          ...BorderStyleResolver.resolve(
                            tokens,
                            schemeTokens,
                            isSelected || isHighlighted
                              ? schemeTokens.ramps.brand.step8
                              : schemeTokens.borderSubtle,
                          ),
                          backgroundColor: itemBg,
                          cursor: isDisabled ? "not-allowed" : "pointer",
                          transition: reducedMotion
                            ? undefined
                            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-grid-item-${item.id}`
                            : undefined
                        }
                        type="button"
                      >
                        <TextPrimitive
                          as="span"
                          style={{ fontSize: TextScaleResolver.resolve(tokens, 18) }}
                        >
                          {item.emoji}
                        </TextPrimitive>
                        <TextPrimitive
                          as="span"
                          style={{
                            maxWidth: "100%",
                            fontSize: tokens.typography.xs.fontSize,
                            color: schemeTokens.foregroundMuted,
                            textAlign: "center",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {item.label}
                        </TextPrimitive>
                      </PressablePrimitive>
                    </Box>
                  );
                })}
              </Box>
            </SurfaceFrame>
          </Box>
        </AnchoredPanel>
      ) : null}
    </Box>
  );
}
