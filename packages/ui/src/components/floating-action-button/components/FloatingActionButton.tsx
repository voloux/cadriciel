import { useCallback, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import {
  MotionView,
  useHaptics,
  usePresence,
  usePressMotion,
  useReducedMotion,
} from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
  useViewport,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useLiveAnnouncer,
  useReducedTransparency,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover/index.js";
import { usePanelEscape } from "../../../hooks/use-panel-escape/index.js";
import {
  ButtonFillResolver,
  ButtonRadiusResolver,
  DomInteractionController,
  FontWeightStyleResolver,
  IconSlot,
  PaintStyleResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { FloatingActionButtonController } from "../controllers/floating_action_button_controller.js";
import { FabPositionStyleResolver } from "../styles/fab_position_style_resolver.js";
import { FabSpeedDialItem } from "./FabSpeedDialItem.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FabKeyEvent } from "../types/fab_key_event.js";
import type { FloatingActionButtonAction } from "../types/floating_action_button_action.js";
import type { FloatingActionButtonProps } from "../types/floating_action_button_props.js";
import type { FloatingActionButtonState } from "../types/floating_action_button_state.js";

export function FloatingActionButton(props: FloatingActionButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const { announce } = useLiveAnnouncer();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const reducedTransparency = useReducedTransparency();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const position = props.position ?? "bottom-end";
  const tone = props.tone ?? "brand";
  const emphasis = props.emphasis ?? config.defaults.button.emphasis;
  const isDisabled = props.disabled === true;
  const isAccessibleDisabled = props.accessibleDisabled === true;
  const isLoading = props.loading === true;
  const isEffectivelyDisabled = isDisabled || isLoading;
  const actions = props.actions ?? [];
  const hasActions = actions.length > 0;
  const isPlusIcon = props.icon === undefined || props.icon === "plus" || props.icon === "plus-lg";
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const showLabel =
    props.extended === true &&
    props.collapsed !== true &&
    props.label !== undefined &&
    props.label.length > 0;

  const prevLoadingRef = useRef(isLoading);
  useEffect(() => {
    if (!prevLoadingRef.current && isLoading) {
      announce(messages.loading, "polite");
    }
    prevLoadingRef.current = isLoading;
  }, [announce, isLoading, messages.loading]);

  const [state, controller] = useMvcController<
    FloatingActionButtonState,
    FloatingActionButtonController
  >(
    () => new FloatingActionButtonController(isEffectivelyDisabled),
    (instance) => {
      instance.syncDisabled(isEffectivelyDisabled);
    },
  );

  const { dialOpen, pressed, hovered } = state;

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: isEffectivelyDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const magnetic = useMagneticHover(
    config.interaction.hover.magnetism,
    isEffectivelyDisabled,
    reducedMotion,
  );
  const dialPresence = usePresence(dialOpen && hasActions, { exitDurationMs: 180 });
  const isDialExiting = dialPresence.phase === "exiting";

  // Speed-dial items unmount when the dial closes; focus returns to the button that
  // opened it instead of falling back to <body>.
  const fabNodeRef = useRef<unknown>(null);

  const handleSelectSpeedDialAction = useCallback(
    (action: FloatingActionButtonAction): void => {
      haptics.trigger("selection");
      controller.closeDial(fabNodeRef.current);
      action.onPress();
    },
    [haptics, controller],
  );

  const { onPress } = props;

  const handlePrimaryPress = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
    haptics.trigger("impactMedium");
    if (hasActions) {
      controller.toggleDial();
      return;
    }
    if (onPress !== undefined) {
      onPress();
    }
  }, [isEffectivelyDisabled, haptics, hasActions, controller, onPress]);

  const handleCloseDial = useCallback((): void => {
    controller.closeDial();
  }, [controller]);

  const isTopPosition = position === "top-start" || position === "top-end";
  const menuNodeRef = useRef<unknown>(null);
  const handleKeyDown = useCallback(
    (event: FabKeyEvent): void => {
      controller.handleDialKeyDown(event, {
        button: fabNodeRef.current,
        menu: menuNodeRef.current,
        isBelow: isTopPosition,
      });
    },
    [controller, isTopPosition],
  );

  const handleEscapeElsewhere = useCallback((): void => {
    controller.closeDial(fabNodeRef.current);
  }, [controller]);
  usePanelEscape(dialOpen && hasActions, handleEscapeElsewhere);

  const handlePressIn = useCallback((): void => {
    controller.handlePressIn();
  }, [controller]);

  const handlePressOut = useCallback((): void => {
    controller.handlePressOut();
  }, [controller]);

  const handleHoverIn = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
  }, [controller]);

  const viewport = useViewport();
  const offset = tokens.spacing["5"] ?? 20;
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const positionStyle: PrimitiveStyle = useMemo(() => {
    const base = FabPositionStyleResolver.resolve({
      position,
      offset,
      zIndex: config.layout.zIndex.overlay,
    });
    return { ...base, ...given.outer };
  }, [position, offset, config.layout.zIndex.overlay, given.outer]);

  const stackDirection = isTopPosition ? "column" : "column-reverse";
  const stackGap = tokens.spacing["3"] ?? 12;
  const edge = isTopPosition ? positionStyle.top : positionStyle.bottom;
  const dialStyle = FabPositionStyleResolver.resolveDial({
    position,
    taken:
      (typeof edge === "number" ? edge : offset) +
      FloatingActionButtonController.FAB_SIZE_PX +
      stackGap +
      offset,
    gap: tokens.spacing["2"] ?? 8,
    isNarrow: viewport.width < viewport.height,
  });
  const fabSurfaceState = controller.resolveSurfaceState();

  let safeAreaEdges: ReadonlyArray<"top" | "bottom"> = [];
  if (config.layout.safeArea !== "none") {
    safeAreaEdges = isTopPosition ? ["top"] : ["bottom"];
  }

  let scrimAnimation: string | undefined;
  if (!reducedMotion) {
    scrimAnimation = isDialExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter) forwards";
  }

  const scrimStyle = SurfaceEffectsResolver.resolveBackdropBlurStyle({
    scrim: schemeTokens.scrim,
    backdropBlur: config.defaults.sheet.backdropBlur,
    reducedTransparency,
  });

  return (
    <>
      {dialPresence.isMounted ? (
        <Box
          ariaHidden
          onClick={handleCloseDial}
          style={{
            position: "fixed",
            inset: 0,
            ...scrimStyle,
            zIndex: config.layout.zIndex.overlay - 1,
            pointerEvents: isDialExiting ? "none" : undefined,
            animation: scrimAnimation,
          }}
          testId={props.testId !== undefined ? `${props.testId}-scrim` : undefined}
        />
      ) : null}
      <SafeAreaPrimitive edges={safeAreaEdges} style={positionStyle}>
        <Box
          id={props.id}
          onKeyDown={handleKeyDown}
          onMouseDown={DomInteractionController.keepFocusInside}
          style={{
            display: "flex",
            flexDirection: stackDirection,
            alignItems: FabPositionStyleResolver.resolveAlignment(position),
            gap: stackGap,
          }}
        >
          <Box
            onPointerLeave={magnetic.onPointerLeave}
            onPointerMove={magnetic.onPointerMove}
            style={{ display: "inline-flex" }}
          >
            <MotionView
              opacity={pressMotion.opacity}
              scale={pressMotion.scale}
              style={{ display: "inline-flex" }}
              tier="micro"
              translateX={magnetic.offsetX}
              translateY={pressMotion.translateY + magnetic.offsetY}
            >
              <PressablePrimitive
                accessibleDisabled={isDisabled && isAccessibleDisabled}
                ariaBusy={isLoading ? true : undefined}
                ariaDisabled={isLoading && !isDisabled ? true : undefined}
                ariaExpanded={hasActions ? dialOpen : undefined}
                ariaHasPopup={hasActions ? "menu" : undefined}
                ariaLabel={props.ariaLabel ?? props.label ?? "Action"}
                disabled={isDisabled && !isAccessibleDisabled}
                onBlur={handleBlur}
                onFocus={handleFocus}
                onHoverIn={handleHoverIn}
                onHoverOut={handleHoverOut}
                onPress={handlePrimaryPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                ref={fabNodeRef}
                style={{
                  display: "inline-flex",
                  padding: 0,
                  margin: 0,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                }}
                suppressDefaultFocusRing
                testId={props.testId}
                type="button"
              >
                <SurfaceFrame
                  as="span"
                  emphasis={emphasis}
                  radius={ButtonRadiusResolver.resolveRound(tokens, "lg")}
                  state={fabSurfaceState}
                  style={{
                    position: "relative",
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: FloatingActionButtonController.FAB_SIZE_PX,
                    height: FloatingActionButtonController.FAB_SIZE_PX,
                    paddingInline: showLabel ? (tokens.spacing["5"] ?? 20) : 0,
                    gap: showLabel ? (tokens.spacing["2.5"] ?? 10) : 0,
                    boxSizing: "border-box",
                    transition: reducedMotion
                      ? undefined
                      : "padding var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), gap var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)",
                    ...ButtonFillResolver.resolve({
                      tokens,
                      schemeTokens,
                      emphasis,
                      tone,
                      hasExplicitTone: props.tone !== undefined,
                      state: fabSurfaceState,
                    }),
                    ...given.paint,
                  }}
                  suppressTransform
                  tier="floating"
                  tone={tone}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: showLabel ? (tokens.spacing["2.5"] ?? 10) : 0,
                      visibility: isLoading ? "hidden" : "visible",
                    }}
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transform:
                          dialOpen && hasActions && isPlusIcon ? "rotate(45deg)" : "rotate(0deg)",
                        transition: reducedMotion
                          ? undefined
                          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                      }}
                    >
                      <IconSlot icon={props.icon} size="lg" />
                    </TextPrimitive>
                    {showLabel ? (
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily: uiFontFamily,
                          fontSize: tokens.typography.md.fontSize,
                          lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
                          fontWeight: FontWeightStyleResolver.resolve(
                            config.typography.weights.semibold,
                          ),
                          whiteSpace: "nowrap",
                          animation: reducedMotion
                            ? undefined
                            : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both",
                          ...UiLabelStyleResolver.resolveButton(config),
                        }}
                      >
                        {props.label}
                      </TextPrimitive>
                    ) : null}
                  </TextPrimitive>
                  {isLoading ? (
                    <TextPrimitive
                      as="span"
                      style={{
                        position: "absolute",
                        inset: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        pointerEvents: "none",
                      }}
                    >
                      <TextPrimitive
                        as="span"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
                        }}
                      >
                        <Icon name="arrow-clockwise" size="lg" />
                      </TextPrimitive>
                    </TextPrimitive>
                  ) : null}
                </SurfaceFrame>
              </PressablePrimitive>
            </MotionView>
          </Box>

          {dialPresence.isMounted && hasActions ? (
            <Box
              ref={menuNodeRef}
              role="menu"
              style={dialStyle}
              testId={props.testId !== undefined ? `${props.testId}-actions` : undefined}
            >
              {actions.map((action, index) => (
                <FabSpeedDialItem
                  action={action}
                  durationScale={config.motion.durationScale}
                  exiting={isDialExiting}
                  fontFamily={uiFontFamily}
                  fontSize={tokens.typography.sm.fontSize}
                  fontWeight={FontWeightStyleResolver.resolve(config.typography.weights.medium)}
                  gap={tokens.spacing["2"] ?? 8}
                  index={index}
                  key={action.id}
                  lineHeight={tokens.typography.sm.lineHeight}
                  maxWidth={`calc(100vw - ${String(2 * offset)}px)`}
                  onSelect={handleSelectSpeedDialAction}
                  paddingInline={tokens.spacing["3.5"] ?? 14}
                  radius={ButtonRadiusResolver.resolveRound(tokens)}
                  reducedMotion={reducedMotion}
                  testId={
                    props.testId !== undefined ? `${props.testId}-action-${action.id}` : undefined
                  }
                  totalCount={actions.length}
                />
              ))}
            </Box>
          ) : null}
        </Box>
      </SafeAreaPrimitive>
    </>
  );
}
