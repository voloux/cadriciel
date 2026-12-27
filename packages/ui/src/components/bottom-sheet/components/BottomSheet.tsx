import { useCallback, useId, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
  useKeyboardHeight,
  useViewport,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock/index.js";
import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
  PanelContent,
  PanelSizeStyleResolver,
  SurfaceEffectsResolver,
  SwipeGestureController,
} from "../../../shared/index.js";
import { SHEET_SWIPE_DIRECTIONS } from "../constants/sheet_swipe_directions.js";
import { BottomSheetController } from "../controllers/bottom_sheet_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BottomSheetDragCallbacks } from "../types/bottom_sheet_drag_callbacks.js";
import type { BottomSheetKeyEvent } from "../types/bottom_sheet_key_event.js";
import type { BottomSheetPointerEvent } from "../types/bottom_sheet_pointer_event.js";
import type { BottomSheetProps } from "../types/bottom_sheet_props.js";
import type { BottomSheetState } from "../types/bottom_sheet_state.js";

export function BottomSheet(props: BottomSheetProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const viewport = useViewport();
  const keyboard = useKeyboardHeight();
  const gesturesConfig = config.interaction.gestures;

  const detents = BottomSheetController.resolveDetents(props.detents);
  const clampedInitialIndex = Math.max(
    0,
    Math.min(detents.length - 1, props.initialDetentIndex ?? 0),
  );
  const { onOpenChange, onDetentChange } = props;
  const closeOnBackdrop = props.closeOnBackdrop !== false;
  const shouldBlurBackdrop = props.backdropBlur ?? config.defaults.sheet.backdropBlur;
  const viewportHeight = viewport.height > 0 ? viewport.height : 800;

  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "BottomSheet",
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange,
  });

  const [state, controller] = useMvcController<BottomSheetState, BottomSheetController>(
    () => new BottomSheetController(isOpen, clampedInitialIndex),
    (instance) => {
      instance.syncOptions({
        open: isOpen,
        detents,
        viewportHeight,
        closeOnBackdrop,
        gesturesEnabled: gesturesConfig.enabled,
        rubberBand: gesturesConfig.rubberBand,
        swipeThresholdPx: gesturesConfig.swipeThresholdPx,
        swipeVelocityPxPerSec: gesturesConfig.swipeVelocityPxPerSec,
        onOpenChange: setOpen,
        onDetentChange,
      });
    },
  );

  useBodyScrollLock(isOpen);
  const presence = usePresence(isOpen, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();
  const activeDetent = controller.getActiveDetent();

  const dragCallbacks = useMemo<BottomSheetDragCallbacks>(
    () => ({
      onImpactMedium: () => {
        tactile.trigger("impactMedium");
      },
      onBoundary: () => {
        tactile.trigger("boundary");
      },
      onSelection: () => {
        tactile.trigger("selection");
      },
    }),
    [tactile],
  );

  const handleEscape = useCallback((): void => {
    controller.requestClose(dragCallbacks, "escape-key");
  }, [controller, dragCallbacks]);

  const handleCycleDetent = useCallback((): void => {
    controller.cycleDetent(dragCallbacks);
  }, [controller, dragCallbacks]);

  const handleGrabKeyDown = useCallback(
    (event: BottomSheetKeyEvent): void => {
      controller.handleGrabKeyDown(event, dragCallbacks);
    },
    [controller, dragCallbacks],
  );

  const handlePointerDown = useCallback(
    (event: BottomSheetPointerEvent): void => {
      controller.startSheetDrag(event, false, dragCallbacks);
    },
    [controller, dragCallbacks],
  );

  const handleContentPointerDown = useCallback(
    (event: BottomSheetPointerEvent): void => {
      controller.startSheetDrag(event, true, dragCallbacks);
    },
    [controller, dragCallbacks],
  );

  const handlePointerMove = useCallback(
    (event: BottomSheetPointerEvent): void => {
      controller.moveSheetDrag(event, dragCallbacks);
    },
    [controller, dragCallbacks],
  );

  const handlePointerUp = useCallback(
    (event: BottomSheetPointerEvent): void => {
      controller.endSheetDrag(event, dragCallbacks);
    },
    [controller, dragCallbacks],
  );

  const handlePointerCancel = useCallback(
    (event: BottomSheetPointerEvent): void => {
      controller.cancelSheetDrag(event);
    },
    [controller],
  );

  const handleBackdropPointerDown = useCallback((): void => {
    controller.handleBackdropPointerDown();
  }, [controller]);

  const handleBackdropClick = useCallback((): void => {
    controller.handleBackdropClick(dragCallbacks);
  }, [controller, dragCallbacks]);

  const handleSheetPointerDown = useCallback(
    (event: BottomSheetPointerEvent): void => {
      controller.handleSheetPointerDown();
      event.stopPropagation();
    },
    [controller],
  );

  const handleSheetClick = useCallback(
    (event: BottomSheetPointerEvent): void => {
      controller.handleSheetClick();
      event.stopPropagation();
    },
    [controller],
  );

  const handleContentScrollRef = useCallback(
    (node: unknown): void => {
      controller.setContentScrollNode(node);
    },
    [controller],
  );

  const panelPadding = tokens.spacing["5"] ?? 20;
  const { frame: frameStyle, panel: panelStyle } = useMemo(() => {
    const { frame, panel } = PanelSizeStyleResolver.split({
      style: props.style,
      own: {
        width: "100%",
        maxWidth: 640,
        height: `${String(Math.round(activeDetent * 100))}dvh`,
        maxHeight: keyboard > 0 ? `calc(95dvh - ${String(keyboard)}px)` : "95dvh",
      },
    });
    const base: PrimitiveStyle = {
      width: "100%",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      borderEndStartRadius: 0,
      borderEndEndRadius: 0,
      ...BorderStyleResolver.resolveEdge(
        "Top",
        BorderStyleResolver.resolveWidth(tokens),
        BorderStyleResolver.resolveColor(tokens, schemeTokens, schemeTokens.borderSubtle),
      ),
      overflow: "hidden",
      boxSizing: "border-box",
      transition:
        state.isDragging || isMotionReduced
          ? "none"
          : "height var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)",
    };
    return { frame, panel: { ...base, ...panel } };
  }, [
    activeDetent,
    isMotionReduced,
    keyboard,
    props.style,
    schemeTokens,
    state.isDragging,
    tokens,
  ]);

  const backdropBlurStyle = useMemo(
    () =>
      SurfaceEffectsResolver.resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: shouldBlurBackdrop,
        reducedTransparency,
      }),
    [schemeTokens.scrim, shouldBlurBackdrop, reducedTransparency],
  );

  const safeAreaEdges: ReadonlyArray<"bottom"> =
    config.layout.safeArea === "none" ? [] : ["bottom"];

  if (!presence.isMounted) {
    return null;
  }

  let backdropAnimation: string | undefined;
  let sheetAnimation: string | undefined;
  if (!isMotionReduced) {
    backdropAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
    sheetAnimation = isExiting
      ? "vx-sheet-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-sheet-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
  }

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal}
      onRequestClose={isOpen ? handleEscape : undefined}
      visible={presence.isMounted}
    >
      <Box
        dataAttributes={presence.dataAttributes}
        inert={presence.exitingProps.inert}
        onClick={handleBackdropClick}
        onPointerDown={handleBackdropPointerDown}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: config.layout.zIndex.modal,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          alignItems: "center",
          paddingBlockEnd: keyboard > 0 ? keyboard : undefined,
          ...backdropBlurStyle,
          animation: backdropAnimation,
          pointerEvents: presence.exitingProps.style?.pointerEvents,
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
          finalFocusRef={props.finalFocusRef}
          initialFocusRef={props.initialFocusRef}
          onEscapeKeyDown={isOpen ? handleEscape : undefined}
          restoreFocus
          style={{
            ...frameStyle,
            outline: "none",
            touchAction: gesturesConfig.enabled
              ? SwipeGestureController.resolveTouchAction("vertical")
              : undefined,
          }}
          testId={props.testId !== undefined ? `${props.testId}-focus-scope` : undefined}
          trapped
        >
          <Box
            style={{
              width: "100%",
              transform: `translate3d(0, ${String(state.dragOffsetY)}px, 0)`,
              transition:
                state.isDragging || isMotionReduced
                  ? "none"
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
          >
            <Box
              ariaDescribedBy={props.description !== undefined ? descriptionId : undefined}
              ariaLabelledBy={props.title !== undefined ? titleId : undefined}
              ariaModal
              id={props.id}
              onClick={handleSheetClick}
              onPointerDown={handleSheetPointerDown}
              role="dialog"
              style={{ width: "100%", animation: sheetAnimation }}
              testId={props.testId}
            >
              <SurfaceFrame
                emphasis="soft"
                padding={panelPadding}
                radius={ComponentTokenOverrideResolver.resolveRadius(
                  tokens,
                  "modalRadius",
                  tokens.radii.xl,
                )}
                style={panelStyle}
                tier="overlay"
                tone="neutral"
              >
                <Box
                  onLostPointerCapture={handlePointerCancel}
                  onPointerCancel={handlePointerCancel}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    paddingBottom: tokens.spacing["2"] ?? 8,
                    cursor: state.isDragging ? "grabbing" : "grab",
                    touchAction: "none",
                    flexShrink: 0,
                  }}
                >
                  <PressablePrimitive
                    ariaLabel={`Resize sheet (${String(Math.round(activeDetent * 100))}%)`}
                    expandHitTarget
                    onKeyDown={handleGrabKeyDown}
                    onPress={handleCycleDetent}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 48,
                      height: 16,
                      padding: 0,
                      borderRadius: tokens.radii.full,
                      borderWidth: 0,
                      backgroundColor: "transparent",
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-handle` : undefined}
                    type="button"
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        display: "inline-block",
                        width: state.isDragging ? 56 : 40,
                        height: 4,
                        borderRadius: tokens.radii.full,
                        backgroundColor: state.isDragging
                          ? schemeTokens.foregroundMuted
                          : schemeTokens.borderStrong,
                        transition: !isMotionReduced
                          ? "width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                          : undefined,
                      }}
                    />
                  </PressablePrimitive>
                </Box>

                {props.title !== undefined || props.description !== undefined ? (
                  <Box
                    onLostPointerCapture={handlePointerCancel}
                    onPointerCancel={handlePointerCancel}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: tokens.spacing["1"] ?? 4,
                      flexShrink: 0,
                      touchAction: gesturesConfig.enabled ? "none" : undefined,
                    }}
                  >
                    {props.title !== undefined ? (
                      <TextPrimitive
                        as="h2"
                        id={titleId}
                        style={{
                          margin: 0,
                          ...HeadingTextStyleResolver.resolve(config, tokens.typography.lg),
                          fontWeight: FontWeightStyleResolver.resolve(
                            config.typography.weights.semibold,
                          ),
                          color: schemeTokens.foreground,
                        }}
                      >
                        {props.title}
                      </TextPrimitive>
                    ) : null}
                    {props.description !== undefined ? (
                      <TextPrimitive
                        as="p"
                        id={descriptionId}
                        style={{
                          margin: 0,
                          fontFamily:
                            config.typography.fontFamily[config.typography.roles.ui].join(", "),
                          fontSize: tokens.typography.sm.fontSize,
                          lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {props.description}
                      </TextPrimitive>
                    ) : null}
                  </Box>
                ) : null}

                <PanelContent
                  ariaLabelledBy={props.title !== undefined ? titleId : undefined}
                  hasFooter={false}
                  hasHeader
                  onLostPointerCapture={handlePointerCancel}
                  onPointerCancel={handlePointerCancel}
                  onPointerDown={handleContentPointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  panelStyle={{ padding: panelPadding, ...panelStyle }}
                  ref={handleContentScrollRef}
                  swipeDirections={gesturesConfig.enabled ? SHEET_SWIPE_DIRECTIONS : undefined}
                >
                  <SafeAreaPrimitive edges={safeAreaEdges}>{props.children}</SafeAreaPrimitive>
                </PanelContent>
              </SurfaceFrame>
            </Box>
          </Box>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
