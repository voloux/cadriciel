import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, useHaptics, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  SurfaceRecipeController,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useOverflowMeasure } from "../../../hooks/use-overflow-measure/index.js";
import {
  ButtonRadiusResolver,
  ControlLabelStyleResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { DropdownMenu } from "../../dropdown-menu/index.js";
import { ActionBarController } from "../controllers/action_bar_controller.js";
import { ActionBarButton } from "./ActionBarButton.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActionBarItem } from "../types/action_bar_item.js";
import type { ActionBarKeyEvent } from "../types/action_bar_key_event.js";
import type { ActionBarProps } from "../types/action_bar_props.js";
import type { ActionBarState } from "../types/action_bar_state.js";

export function ActionBar(props: ActionBarProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const emphasis = props.emphasis ?? "glass";
  const tone = props.tone ?? "neutral";
  const { activeTokens: schemeTokens } = useSurfaceContent({ tier: "floating", emphasis, tone });
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  const barPadding = tokens.spacing["3.5"] ?? 14;
  const barPaddingBlock = tokens.spacing["2"] ?? 8;
  const actionRadius = ButtonRadiusResolver.resolveRound(tokens, "sm");
  // The bar follows the corners of its buttons at the distance of its padding.
  const barRadius =
    actionRadius === 0 ? 0 : Math.min(tokens.radii.full, actionRadius + barPaddingBlock);
  const barGap = tokens.spacing["2"] ?? 8;
  const actionGap = tokens.spacing["1"] ?? 4;
  const dividerWidth = 1;
  const iconButtonSize = tokens.controlHeights.sm;
  const { borderWidth } = SurfaceRecipeController.resolve(tokens, {
    tier: "floating",
    emphasis,
    tone,
    state: "rest",
    scheme: schemeTokens.scheme,
  });
  const labelSize = tokens.typography.sm.fontSize;
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const actionKeys = props.actions.map(
    (action) => `${action.id}:${action.label}:${String(labelSize)}`,
  );
  const overflow = useOverflowMeasure({
    itemKeys: actionKeys,
    fixedKeys: ["count"],
    fixedWidth: 2 * (barPadding + borderWidth) + 3 * barGap + dividerWidth + iconButtonSize,
    gap: actionGap,
    overflowButtonWidth: iconButtonSize,
    minimumItemWidth: TextScaleResolver.resolveRoom(tokens, 96),
  });
  const visibleActions = props.actions.slice(0, overflow.visibleCount);
  const overflowActions = props.actions.slice(overflow.visibleCount);

  const [state, controller] = useMvcController<ActionBarState, ActionBarController>(
    () => new ActionBarController(props.selectedCount),
    (instance) => {
      instance.syncSelectedCount(props.selectedCount);
    },
  );

  const { onClear } = props;

  const handleClear = useCallback((): void => {
    haptics.trigger("selection");
    onClear();
  }, [haptics, onClear]);

  const handleSelectAction = useCallback(
    (action: ActionBarItem): void => {
      haptics.trigger("impactLight");
      action.onPress();
    },
    [haptics],
  );

  const handleKeyDown = useCallback(
    (event: ActionBarKeyEvent): void => {
      if (ActionBarController.shouldClearOnKey(event.key)) {
        event.preventDefault();
        haptics.trigger("selection");
        onClear();
      }
    },
    [haptics, onClear],
  );

  const gutter = tokens.spacing["4"] ?? 16;
  const placement = ActionBarController.resolvePlacement(props.style);
  const containerStyle: PrimitiveStyle = useMemo(() => {
    const margins = `${String(2 * gutter)}px`;
    const base: PrimitiveStyle = {
      position: "fixed",
      bottom: placement === "in-flow" ? undefined : (tokens.spacing["5"] ?? 20),
      // Without a width, a browser only gives the bar the half of the window beside `left`.
      ...(placement === "centered"
        ? { left: "50%", transform: "translateX(-50%)", width: "max-content" }
        : {}),
      maxWidth:
        placement === "in-flow" ? "100%" : `min(calc(100% - ${margins}), calc(100vw - ${margins}))`,
      zIndex: config.layout.zIndex.overlay,
      display: "flex",
      justifyContent: "center",
      boxSizing: "border-box",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, placement, gutter, config.layout.zIndex.overlay, props.style]);

  if (!state.visible) {
    return null;
  }

  const countText = ActionBarController.formatCountText(props.selectedCount, props.selectionLabel);

  const safeAreaEdges: ReadonlyArray<"bottom"> =
    config.layout.safeArea === "none" ? [] : ["bottom"];

  const bar = (
    <MotionView
      style={{
        display: "inline-flex",
        ...ControlLabelStyleResolver.WRAPPER,
        animation: reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
      }}
      tier="standard"
    >
      <Box
        ariaLabel={props.ariaLabel ?? "Bulk actions"}
        id={props.id}
        onKeyDown={handleKeyDown}
        role="toolbar"
        style={{
          display: "inline-flex",
          ...ControlLabelStyleResolver.WRAPPER,
          borderRadius: barRadius,
        }}
        tabIndex={-1}
        testId={props.testId}
      >
        <SurfaceFrame
          emphasis={emphasis}
          radius={barRadius}
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            ...ControlLabelStyleResolver.WRAPPER,
            boxSizing: "border-box",
            gap: barGap,
            paddingInline: barPadding,
            paddingBlock: barPaddingBlock,
          }}
          tier="floating"
          tone={tone}
        >
          {/* Stable live region around the keyed (re-mounting) count so a changed
                selection size is announced, not only animated. */}
          <Box ariaLive="polite" role="status" style={{ display: "inline-flex", flexShrink: 0 }}>
            <MeasuredView
              onMeasure={(rect) => {
                overflow.measureItem("count", rect);
              }}
              style={{ display: "inline-flex", flexShrink: 0 }}
            >
              <Box
                key={props.selectedCount}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  animation: reducedMotion
                    ? undefined
                    : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both",
                }}
              >
                <TextPrimitive
                  as="span"
                  numberOfLines={1}
                  style={{
                    fontFamily: uiFontFamily,
                    fontSize: labelSize,
                    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foreground,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-count` : undefined}
                >
                  {countText}
                </TextPrimitive>
              </Box>
            </MeasuredView>
          </Box>

          <Box
            ariaHidden
            style={{
              flexShrink: 0,
              width: dividerWidth,
              height: TextScaleResolver.resolveRoom(tokens, 18),
              backgroundColor: schemeTokens.borderSubtle,
            }}
          />

          <Box
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: actionGap,
              minWidth: 0,
            }}
          >
            {visibleActions.map((action, index) => (
              <ActionBarButton
                action={action}
                canShrink={overflow.isTight}
                durationScale={config.motion.durationScale}
                fontFamily={uiFontFamily}
                fontSize={labelSize}
                fontWeight={FontWeightStyleResolver.resolve(config.typography.weights.medium)}
                gap={tokens.spacing["1.5"] ?? 6}
                index={index}
                key={action.id}
                lineHeight={tokens.typography.sm.lineHeight}
                measureKey={actionKeys[index]}
                minHeight={iconButtonSize}
                onMeasure={(rect) => {
                  overflow.measureItem(actionKeys[index] ?? action.id, rect);
                }}
                onSelect={handleSelectAction}
                paddingInline={tokens.spacing["3"] ?? 12}
                radius={actionRadius}
                reducedMotion={reducedMotion}
                testId={
                  props.testId !== undefined ? `${props.testId}-action-${action.id}` : undefined
                }
              />
            ))}
            {overflowActions.length > 0 ? (
              <DropdownMenu
                align="end"
                ariaLabel={messages.moreActions}
                items={overflowActions.map((action) => ({
                  id: action.id,
                  label: action.label,
                  icon: action.icon,
                  tone: action.tone === "danger" ? "danger" : "neutral",
                  disabled: action.disabled,
                  onSelect: () => {
                    handleSelectAction(action);
                  },
                }))}
                testId={props.testId !== undefined ? `${props.testId}-overflow` : undefined}
                trigger={
                  <PressablePrimitive
                    ariaLabel={messages.moreActions}
                    expandHitTarget
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      width: iconButtonSize,
                      height: iconButtonSize,
                      borderRadius: actionRadius,
                      borderWidth: 0,
                      backgroundColor: "transparent",
                      color: schemeTokens.foreground,
                    }}
                    type="button"
                  >
                    <Icon color={schemeTokens.foreground} name="three-dots" size="md" />
                  </PressablePrimitive>
                }
              />
            ) : null}
          </Box>

          <PressablePrimitive
            ariaLabel={props.clearLabel ?? messages.clearSelection}
            expandHitTarget
            onBlur={() => {
              controller.handleClearBlur();
            }}
            onFocus={() => {
              controller.handleClearFocus(shouldShowFocusRing());
            }}
            onHoverIn={() => {
              controller.handleClearHoverIn();
            }}
            onHoverOut={() => {
              controller.handleClearHoverOut();
            }}
            onPress={handleClear}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              width: iconButtonSize,
              height: iconButtonSize,
              borderRadius: actionRadius,
              borderWidth: 0,
              backgroundColor: state.clearHovered
                ? TonalFillResolver.resolve(schemeTokens)
                : "transparent",
              boxShadow: state.clearFocused ? focusRingShadow : undefined,
              outline: "none",
              color: state.clearHovered ? schemeTokens.foreground : schemeTokens.foregroundMuted,
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
            type="button"
          >
            <Icon
              color={state.clearHovered ? schemeTokens.foreground : schemeTokens.foregroundMuted}
              name="x-lg"
              size="md"
            />
          </PressablePrimitive>
        </SurfaceFrame>
      </Box>
    </MotionView>
  );

  if (placement === "in-flow") {
    return (
      <SafeAreaPrimitive edges={safeAreaEdges} style={containerStyle}>
        <MeasuredView
          onMeasure={overflow.measureContainer}
          style={{ display: "flex", justifyContent: "center", flex: 1, minWidth: 0 }}
        >
          {bar}
        </MeasuredView>
      </SafeAreaPrimitive>
    );
  }

  // The bar is only as wide as its content, so the room it has is measured beside it.
  return (
    <>
      <MeasuredView
        onMeasure={overflow.measureContainer}
        style={{
          position: props.style?.position ?? "fixed",
          left: props.style?.left ?? gutter,
          right: props.style?.right ?? gutter,
          bottom: 0,
          height: 0,
          pointerEvents: "none",
        }}
      />
      <SafeAreaPrimitive edges={safeAreaEdges} style={containerStyle}>
        {bar}
      </SafeAreaPrimitive>
    </>
  );
}
