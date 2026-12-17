import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  Icon,
  PortalPrimitive,
  TextPrimitive,
  useKeyboardHeight,
} from "@voloux/ui/primitives";
import {
  InteractiveSurface,
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock/index.js";
import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { ModalController } from "../controllers/modal_controller.js";
import { ModalMaxWidthStyleResolver } from "../styles/modal_max_width_style_resolver.js";

import type { ReactElement } from "react";

import type { DisclosureState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ModalDragCallbacks } from "../types/modal_drag_callbacks.js";
import type { ModalDragOffset } from "../types/modal_drag_offset.js";
import type { ModalPointerEvent } from "../types/modal_pointer_event.js";
import type { ModalProps } from "../types/modal_props.js";

export function Modal(props: ModalProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const keyboardHeight = useKeyboardHeight();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const [closeHovered, setCloseHovered] = useState(false);

  const { onOpenChange, onSizeChange } = props;
  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "Modal",
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange,
  });
  const closeOnBackdrop = props.closeOnBackdrop !== false;
  const closeOnEscape = props.closeOnEscape !== false;
  const showCloseButton = props.showCloseButton !== false;
  const size = props.size ?? "md";
  const depth = Math.max(0, props.nestingDepth ?? 0);
  const recessionScale = ModalController.computeRecessionScale(depth);
  const recessionTranslateY = ModalController.computeRecessionTranslateY(depth);
  const resizable =
    props.resizable === true && size !== "full" && config.interaction.resizing.enabled;
  const draggable = props.draggable === true;
  const swipeToDismiss = props.swipeToDismiss === true;

  const panelRef = useRef<unknown>(null);
  const [, controller] = useMvcController<DisclosureState, ModalController>(
    () => new ModalController(isOpen),
    (instance) => {
      instance.syncOptions({
        open: isOpen,
        closeOnBackdrop,
        closeOnEscape,
        draggable,
        doubleTapWindowMs: config.interaction.gestures.doubleTapWindowMs,
        onOpenChange: (nextOpen, details) => {
          const accepted = setOpen(nextOpen, details?.reason ?? "programmatic", details?.event);
          if (!accepted) {
            details?.cancel();
          }
        },
      });
    },
  );

  useBodyScrollLock(isOpen);
  const presence = usePresence(isOpen, { exitDurationMs: 160, elementRef: panelRef });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();

  const tactile = useTactileFeedback();
  const prevOpenRef = useRef(isOpen);
  useEffect(() => {
    if (!prevOpenRef.current && isOpen) {
      tactile.trigger("impactLight");
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, tactile]);

  const baseMaxWidth = useMemo(() => ModalMaxWidthStyleResolver.resolve(size), [size]);
  const defaultWidthPx = typeof baseMaxWidth === "number" ? baseMaxWidth : 540;
  const minWidth = props.minWidth ?? 320;
  const maxWidthLimit = props.maxWidth ?? 1200;
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const activeWidthPx = customWidth ?? defaultWidthPx;
  const maxWidth: number | string = resizable ? activeWidthPx : baseMaxWidth;

  const [dragOffset, setDragOffset] = useState<ModalDragOffset>({ x: 0, y: 0 });
  const [isHeaderDragging, setIsHeaderDragging] = useState(false);

  const triggerCloseTactile = useCallback((): void => {
    tactile.trigger("impactLight");
  }, [tactile]);

  const handleClose = useCallback((): void => {
    controller.requestClose(triggerCloseTactile);
  }, [controller, triggerCloseTactile]);

  const handleWidthChange = useCallback(
    (nextWidth: number): void => {
      setCustomWidth(nextWidth);
      onSizeChange?.(nextWidth);
    },
    [onSizeChange],
  );

  const resize = useResizeHandle({
    orientation: "horizontal",
    size: activeWidthPx,
    defaultSize: defaultWidthPx,
    minSize: minWidth,
    maxSize: maxWidthLimit,
    enabled: resizable,
    onSizeChange: handleWidthChange,
  });

  const handleResizeClick = useCallback(
    (event: ModalPointerEvent): void => {
      event.stopPropagation();
      controller.handleResizeClick(Date.now(), resize.handlers.onDoubleClick);
    },
    [controller, resize.handlers],
  );

  const swipe = useSwipeGesture({
    axis: "vertical",
    enabled: swipeToDismiss && !isHeaderDragging && !resize.isResizing,
    allowPositive: true,
    allowNegative: false,
    onSwipeCommit: () => {
      handleClose();
    },
  });

  const headerDragCallbacks = useMemo<ModalDragCallbacks>(
    () => ({
      onDraggingChange: setIsHeaderDragging,
      onOffsetChange: setDragOffset,
      onDragStartTactile: () => {
        tactile.trigger("dragStart");
      },
      onSnapTactile: () => {
        tactile.trigger("snap");
      },
    }),
    [tactile],
  );

  const handleHeaderPointerDown = useCallback(
    (event: ModalPointerEvent): void => {
      controller.startHeaderDrag(event, dragOffset, headerDragCallbacks);
    },
    [controller, dragOffset, headerDragCallbacks],
  );

  const handleHeaderPointerMove = useCallback(
    (event: ModalPointerEvent): void => {
      controller.moveHeaderDrag(event, headerDragCallbacks);
    },
    [controller, headerDragCallbacks],
  );

  const handleHeaderPointerEnd = useCallback(
    (event: ModalPointerEvent): void => {
      controller.endHeaderDrag(event, headerDragCallbacks);
    },
    [controller, headerDragCallbacks],
  );

  const handleBackdropPointerDown = useCallback((): void => {
    controller.handleBackdropPointerDown();
  }, [controller]);

  const handleBackdropClick = useCallback((): void => {
    controller.handleBackdropClick(triggerCloseTactile);
  }, [controller, triggerCloseTactile]);

  const handleEscape = useCallback((): void => {
    controller.handleEscape(triggerCloseTactile);
  }, [controller, triggerCloseTactile]);

  const handlePanelPointerDown = useCallback(
    (event: ModalPointerEvent): void => {
      controller.handlePanelPointerDown();
      event.stopPropagation();
      if (swipeToDismiss) {
        swipe.handlers.onPointerDown({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }
    },
    [controller, swipe.handlers, swipeToDismiss],
  );

  const handlePanelPointerMove = useCallback(
    (event: ModalPointerEvent): void => {
      if (swipeToDismiss) {
        swipe.handlers.onPointerMove({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }
    },
    [swipe.handlers, swipeToDismiss],
  );

  const handlePanelPointerUp = useCallback(
    (event: ModalPointerEvent): void => {
      if (swipeToDismiss) {
        swipe.handlers.onPointerUp({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }
    },
    [swipe.handlers, swipeToDismiss],
  );

  const handlePanelPointerCancel = useCallback(
    (event: ModalPointerEvent): void => {
      if (swipeToDismiss) {
        swipe.handlers.onPointerCancel({
          pointerId: event.pointerId ?? 0,
          clientX: event.clientX,
          clientY: event.clientY,
          currentTarget: event.currentTarget,
        });
      }
    },
    [swipe.handlers, swipeToDismiss],
  );

  const handlePanelClick = useCallback(
    (event: ModalPointerEvent): void => {
      controller.handlePanelClick();
      event.stopPropagation();
    },
    [controller],
  );

  const panelStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      width: "100%",
      maxWidth,
      maxHeight:
        keyboardHeight > 0
          ? `calc(100dvh - ${String(keyboardHeight + 32)}px)`
          : "calc(100dvh - 48px)",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["4"] ?? 16,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [keyboardHeight, maxWidth, tokens.spacing, props.style]);

  const shouldBlurBackdrop = props.backdropBlur ?? config.defaults.sheet.backdropBlur;
  const backdropBlurStyle = useMemo(
    () =>
      SurfaceEffectsResolver.resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: shouldBlurBackdrop,
        reducedTransparency,
      }),
    [schemeTokens.scrim, shouldBlurBackdrop, reducedTransparency],
  );

  if (!presence.isMounted) {
    return null;
  }

  let backdropAnimation: string | undefined;
  let panelAnimation: string | undefined;
  if (!isMotionReduced) {
    backdropAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
    panelAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
  }

  let headerCursor: "grab" | "grabbing" | undefined;
  if (draggable) {
    headerCursor = isHeaderDragging ? "grabbing" : "grab";
  }

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal + depth * 10}
      onRequestClose={handleEscape}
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
          zIndex: config.layout.zIndex.modal + depth * 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: tokens.spacing["4"] ?? 16,
          paddingBottom:
            keyboardHeight > 0
              ? (tokens.spacing["4"] ?? 16) + keyboardHeight
              : (tokens.spacing["4"] ?? 16),
          pointerEvents: presence.exitingProps.style?.pointerEvents,
          ...backdropBlurStyle,
          animation: backdropAnimation,
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
          finalFocusRef={props.finalFocusRef}
          initialFocusRef={props.initialFocusRef}
          onEscapeKeyDown={handleEscape}
          restoreFocus
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            maxWidth,
            outline: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-focus-scope` : undefined}
          trapped
        >
          <MotionView
            scale={recessionScale}
            style={{ width: "100%", display: "flex", justifyContent: "center" }}
            testID={props.testId !== undefined ? `${props.testId}-motion` : undefined}
            tier="standard"
            translateY={recessionTranslateY}
          >
            <Box
              ariaDescribedBy={props.description !== undefined ? descriptionId : undefined}
              ariaLabel={props.ariaLabel}
              ariaLabelledBy={props.title !== undefined ? titleId : undefined}
              ariaModal
              dataAttributes={presence.dataAttributes}
              id={props.id}
              onClick={handlePanelClick}
              onLostPointerCapture={handlePanelPointerCancel}
              onPointerCancel={handlePanelPointerCancel}
              onPointerDown={handlePanelPointerDown}
              onPointerMove={handlePanelPointerMove}
              onPointerUp={handlePanelPointerUp}
              ref={panelRef}
              role="dialog"
              style={{
                position: "relative",
                width: "100%",
                touchAction: swipeToDismiss ? "pan-x" : undefined,
                transform:
                  dragOffset.x !== 0 || dragOffset.y !== 0 || swipe.offsetPx !== 0
                    ? `translate3d(${String(dragOffset.x)}px, ${String(dragOffset.y + swipe.offsetPx)}px, 0)`
                    : undefined,
                transition:
                  isHeaderDragging || swipe.isSwiping || isMotionReduced
                    ? "none"
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                animation: panelAnimation,
              }}
              testId={props.testId}
            >
              <SurfaceFrame
                emphasis="soft"
                padding={tokens.spacing["6"] ?? 24}
                radius={ComponentTokenOverrideResolver.parseRadiusToken(
                  config.defaults.tokens.modalRadius,
                  tokens.radii.xl,
                )}
                style={panelStyle}
                tier="overlay"
                tone="neutral"
              >
                {props.title !== undefined || showCloseButton ? (
                  <Box
                    onLostPointerCapture={draggable ? handleHeaderPointerEnd : undefined}
                    onPointerCancel={draggable ? handleHeaderPointerEnd : undefined}
                    onPointerDown={draggable ? handleHeaderPointerDown : undefined}
                    onPointerMove={draggable ? handleHeaderPointerMove : undefined}
                    onPointerUp={draggable ? handleHeaderPointerEnd : undefined}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: tokens.spacing["3"] ?? 12,
                      flexShrink: 0,
                      cursor: headerCursor,
                      touchAction: draggable ? "none" : undefined,
                      userSelect: draggable ? "none" : undefined,
                    }}
                  >
                    <Box
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: tokens.spacing["1"] ?? 4,
                        flex: 1,
                      }}
                    >
                      {props.title !== undefined ? (
                        <TextPrimitive
                          as="h2"
                          id={titleId}
                          style={{
                            margin: 0,
                            fontFamily:
                              config.typography.fontFamily[config.typography.roles.ui].join(", "),
                            fontSize: tokens.typography.lg.fontSize,
                            lineHeight: `${String(tokens.typography.lg.lineHeight)}px`,
                            fontWeight: FontWeightStyleResolver.resolve(
                              config.typography.weights.semibold,
                            ),
                            color: schemeTokens.foreground,
                            textWrap: config.typography.textWrapHeadings,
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
                            textWrap: config.typography.textWrapBody,
                          }}
                        >
                          {props.description}
                        </TextPrimitive>
                      ) : null}
                    </Box>
                    {showCloseButton ? (
                      <InteractiveSurface
                        accessibilityLabel={messages.close}
                        accessibilityRole="button"
                        emphasis="ghost"
                        expandHitTarget
                        onHoverChange={setCloseHovered}
                        onPress={handleClose}
                        radius={tokens.radii.sm}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 32,
                          height: 32,
                          padding: 0,
                          flexShrink: 0,
                        }}
                        testID={props.testId !== undefined ? `${props.testId}-close` : undefined}
                        tier="base"
                        tone="neutral"
                      >
                        <TextPrimitive
                          as="span"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            transform:
                              closeHovered && !isMotionReduced ? "rotate(90deg)" : "rotate(0deg)",
                            transition: !isMotionReduced
                              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                              : undefined,
                          }}
                        >
                          <Icon color={schemeTokens.foregroundMuted} name="x-lg" size={16} />
                        </TextPrimitive>
                      </InteractiveSurface>
                    ) : null}
                  </Box>
                ) : null}

                {props.children !== undefined ? (
                  <Box
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                      minHeight: 0,
                      overflowY: "auto",
                    }}
                  >
                    {props.children}
                  </Box>
                ) : null}

                {props.footer !== undefined ? (
                  <Box
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: tokens.spacing["2"] ?? 8,
                      flexShrink: 0,
                    }}
                  >
                    {props.footer}
                  </Box>
                ) : null}
              </SurfaceFrame>
              {resizable ? (
                <Box
                  ariaLabel="Resize modal width"
                  ariaOrientation="vertical"
                  ariaValueMax={maxWidthLimit}
                  ariaValueMin={minWidth}
                  ariaValueNow={Math.round(activeWidthPx)}
                  onClick={handleResizeClick}
                  onKeyDown={resize.handlers.onKeyDown}
                  onLostPointerCapture={(event) => {
                    event.stopPropagation();
                    resize.handlers.onLostPointerCapture({
                      pointerId: event.pointerId ?? 0,
                      clientX: event.clientX,
                      clientY: event.clientY,
                      currentTarget: event.currentTarget,
                    });
                  }}
                  onPointerCancel={(event) => {
                    event.stopPropagation();
                    resize.handlers.onPointerCancel({
                      pointerId: event.pointerId ?? 0,
                      clientX: event.clientX,
                      clientY: event.clientY,
                      currentTarget: event.currentTarget,
                    });
                  }}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    resize.handlers.onPointerDown({
                      pointerId: event.pointerId ?? 0,
                      clientX: event.clientX,
                      clientY: event.clientY,
                      currentTarget: event.currentTarget,
                    });
                  }}
                  onPointerMove={(event) => {
                    event.stopPropagation();
                    resize.handlers.onPointerMove({
                      pointerId: event.pointerId ?? 0,
                      clientX: event.clientX,
                      clientY: event.clientY,
                      currentTarget: event.currentTarget,
                    });
                  }}
                  onPointerUp={(event) => {
                    event.stopPropagation();
                    resize.handlers.onPointerUp({
                      pointerId: event.pointerId ?? 0,
                      clientX: event.clientX,
                      clientY: event.clientY,
                      currentTarget: event.currentTarget,
                    });
                  }}
                  role="separator"
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    insetInlineEnd: -Math.floor(resize.hitWidthPx / 2),
                    width: resize.hitWidthPx,
                    zIndex: 2,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "col-resize",
                    touchAction: "none",
                    outline: "none",
                  }}
                  tabIndex={0}
                  testId={props.testId !== undefined ? `${props.testId}-resize-handle` : undefined}
                >
                  <Box
                    style={{
                      width: 2,
                      height: 32,
                      borderRadius: tokens.radii.full,
                      backgroundColor: resize.isResizing
                        ? schemeTokens.ramps.brand.step9
                        : schemeTokens.borderStrong,
                    }}
                  />
                  {resize.showHud ? (
                    <Box
                      style={{
                        position: "absolute",
                        top: "50%",
                        insetInlineEnd: resize.hitWidthPx + 8,
                        transform: "translateY(-50%)",
                        paddingInline: tokens.spacing["2"] ?? 8,
                        paddingBlock: tokens.spacing["1"] ?? 4,
                        borderRadius: tokens.radii.sm,
                        backgroundColor: schemeTokens.foreground,
                        pointerEvents: "none",
                        whiteSpace: "nowrap",
                      }}
                      testId={props.testId !== undefined ? `${props.testId}-resize-hud` : undefined}
                    >
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily:
                            config.typography.fontFamily[config.typography.roles.ui].join(", "),
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                          fontVariantNumeric: "tabular-nums",
                          color: schemeTokens.ramps.neutral.step1,
                        }}
                      >
                        {resize.hudLabel}
                      </TextPrimitive>
                    </Box>
                  ) : null}
                </Box>
              ) : null}
            </Box>
          </MotionView>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
