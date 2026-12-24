import { useCallback, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, useHaptics, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useOverflowMeasure } from "../../../hooks/use-overflow-measure/index.js";
import { FontWeightStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";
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
  const actionsContainerRef = useRef<unknown>(null);
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  const visibleActionCount = useOverflowMeasure({
    containerRef: actionsContainerRef,
    itemCount: props.actions.length,
    estimatedItemWidthPx: 100,
    overflowButtonWidthPx: 40,
    gapPx: 0,
    enabled: props.actions.length > 1,
  });
  const visibleActions = props.actions.slice(0, visibleActionCount);
  const overflowActions = props.actions.slice(visibleActionCount);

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

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const usesCustomPlacement =
      props.style?.position === "static" ||
      props.style?.position === "relative" ||
      props.style?.left !== undefined ||
      props.style?.right !== undefined;
    const base: PrimitiveStyle = {
      position: "fixed",
      bottom: tokens.spacing["5"] ?? 20,
      ...(usesCustomPlacement ? {} : { left: "50%", transform: "translateX(-50%)" }),
      zIndex: config.layout.zIndex.overlay,
      display: "flex",
      justifyContent: "center",
      maxWidth: "100%",
      boxSizing: "border-box",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, config.layout.zIndex.overlay, props.style]);

  if (!state.visible) {
    return null;
  }

  const countText = ActionBarController.formatCountText(props.selectedCount, props.selectionLabel);

  const safeAreaEdges: ReadonlyArray<"bottom"> =
    config.layout.safeArea === "none" ? [] : ["bottom"];

  return (
    <SafeAreaPrimitive edges={safeAreaEdges} style={containerStyle}>
      <MotionView
        style={{
          display: "inline-flex",
          maxWidth: "100%",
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
          style={{ maxWidth: "100%", borderRadius: tokens.radii.full }}
          tabIndex={-1}
          testId={props.testId}
        >
          <SurfaceFrame
            emphasis={emphasis}
            radius={tokens.radii.full}
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              maxWidth: "100%",
              boxSizing: "border-box",
              gap: tokens.spacing["2"] ?? 8,
              paddingInline: tokens.spacing["3.5"] ?? 14,
              paddingBlock: tokens.spacing["2"] ?? 8,
            }}
            tier="floating"
            tone={tone}
          >
            {/* Stable live region around the keyed (re-mounting) count so a changed
                selection size is announced, not only animated. */}
            <Box ariaLive="polite" role="status" style={{ display: "inline-flex" }}>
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
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foreground,
                    whiteSpace: "nowrap",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-count` : undefined}
                >
                  {countText}
                </TextPrimitive>
              </Box>
            </Box>

            <Box
              ariaHidden
              style={{ width: 1, height: 18, backgroundColor: schemeTokens.borderSubtle }}
            />

            <Box
              ref={actionsContainerRef}
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: 0,
                minWidth: 0,
                flex: 1,
              }}
            >
              {visibleActions.map((action, index) => (
                <ActionBarButton
                  action={action}
                  durationScale={config.motion.durationScale}
                  fontFamily={config.typography.fontFamily[config.typography.roles.ui].join(", ")}
                  fontSize={tokens.typography.sm.fontSize}
                  fontWeight={FontWeightStyleResolver.resolve(config.typography.weights.medium)}
                  gap={tokens.spacing["1.5"] ?? 6}
                  index={index}
                  key={action.id}
                  lineHeight={tokens.typography.sm.lineHeight}
                  minHeight={tokens.controlHeights.sm}
                  onSelect={handleSelectAction}
                  paddingInline={tokens.spacing["3"] ?? 12}
                  radiusFull={tokens.radii.full}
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
                        width: tokens.controlHeights.sm,
                        height: tokens.controlHeights.sm,
                        borderRadius: tokens.radii.full,
                        borderWidth: 0,
                        backgroundColor: "transparent",
                        color: schemeTokens.foreground,
                      }}
                      type="button"
                    >
                      <Icon color={schemeTokens.foreground} name="three-dots" size={16} />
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
                width: tokens.controlHeights.sm,
                height: tokens.controlHeights.sm,
                borderRadius: tokens.radii.full,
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
                size={16}
              />
            </PressablePrimitive>
          </SurfaceFrame>
        </Box>
      </MotionView>
    </SafeAreaPrimitive>
  );
}
