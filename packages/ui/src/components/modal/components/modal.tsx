import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { MotionView, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  Icon,
  PortalPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  InteractiveSurface,
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveModalMaxWidth } from "../styles/resolve-modal-max-width.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ModalProps } from "../types/modal-props.js";

interface ModalPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
  readonly stopPropagation: () => void;
}

interface HeaderDragSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly originX: number;
  readonly originY: number;
  activated: boolean;
}

const HEADER_DRAG_ACTIVATION_PX = 4;

/**
 * Follows a pressed pointer that is not captured yet, wherever on the page it goes, and returns a
 * disposer. Only used until the press turns into a drag and the drag zone captures the pointer.
 */
function watchUncapturedPointer(
  pointerId: number,
  onMove: (event: PointerEvent) => void,
  onEnd: () => void,
): () => void {
  const hostDocument = "document" in globalThis ? globalThis.document : undefined;
  if (hostDocument === undefined) {
    return (): void => undefined;
  }
  const handleMove = (event: PointerEvent): void => {
    if (event.pointerId === pointerId) {
      onMove(event);
    }
  };
  const handleEnd = (event: PointerEvent): void => {
    if (event.pointerId === pointerId) {
      onEnd();
    }
  };
  hostDocument.addEventListener("pointermove", handleMove, true);
  hostDocument.addEventListener("pointerup", handleEnd, true);
  hostDocument.addEventListener("pointercancel", handleEnd, true);
  return (): void => {
    hostDocument.removeEventListener("pointermove", handleMove, true);
    hostDocument.removeEventListener("pointerup", handleEnd, true);
    hostDocument.removeEventListener("pointercancel", handleEnd, true);
  };
}

export function Modal(props: ModalProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const [closeHovered, setCloseHovered] = useState(false);

  useBodyScrollLock(props.open);
  const presence = usePresence(props.open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();
  const pointerDownInsidePanelRef = useRef(false);

  const { onOpenChange, onSizeChange } = props;
  const closeOnBackdrop = props.closeOnBackdrop !== false;
  const closeOnEscape = props.closeOnEscape !== false;
  const showCloseButton = props.showCloseButton !== false;
  const size = props.size ?? "md";
  const depth = Math.max(0, props.nestingDepth ?? 0);
  const recessionScale = 0.96 ** depth;
  const recessionTranslateY = depth * -12;
  const resizable =
    props.resizable === true && size !== "full" && config.interaction.resizing.enabled;
  const draggable = props.draggable === true;
  const swipeToDismiss = props.swipeToDismiss === true;

  const tactile = useTactileFeedback();
  const prevOpenRef = useRef(props.open);
  useEffect(() => {
    if (!prevOpenRef.current && props.open) {
      tactile.trigger("impactLight");
    }
    prevOpenRef.current = props.open;
  }, [props.open, tactile]);

  const baseMaxWidth = useMemo(() => resolveModalMaxWidth(size), [size]);
  const defaultWidthPx = typeof baseMaxWidth === "number" ? baseMaxWidth : 540;
  const minWidth = props.minWidth ?? 320;
  const maxWidthLimit = props.maxWidth ?? 1200;
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const activeWidthPx = customWidth ?? defaultWidthPx;
  const maxWidth: number | string = resizable ? activeWidthPx : baseMaxWidth;

  const [dragOffset, setDragOffset] = useState<{ readonly x: number; readonly y: number }>({
    x: 0,
    y: 0,
  });
  const [isHeaderDragging, setIsHeaderDragging] = useState(false);
  const headerDragSessionRef = useRef<HeaderDragSession | null>(null);
  const stopHeaderDragWatchRef = useRef<(() => void) | null>(null);

  const handleClose = useCallback((): void => {
    tactile.trigger("impactLight");
    if (onOpenChange !== undefined) {
      onOpenChange(false);
    }
  }, [onOpenChange, tactile]);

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

  const lastResizeClickMsRef = useRef<number>(0);
  const handleResizeClick = useCallback(
    (event: ModalPointerEvent): void => {
      event.stopPropagation();
      const now = Date.now();
      if (
        now - lastResizeClickMsRef.current <=
        Math.max(300, config.interaction.gestures.doubleTapWindowMs)
      ) {
        lastResizeClickMsRef.current = 0;
        resize.handlers.onDoubleClick();
        return;
      }
      lastResizeClickMsRef.current = now;
    },
    [config.interaction.gestures.doubleTapWindowMs, resize.handlers],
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

  const handleHeaderPointerMove = useCallback(
    (event: ModalPointerEvent): void => {
      const session = headerDragSessionRef.current;
      const pointerId = event.pointerId ?? 0;
      if (session === null || session.pointerId !== pointerId) {
        return;
      }
      const deltaX = event.clientX - session.startX;
      const deltaY = event.clientY - session.startY;
      if (!session.activated) {
        if (Math.hypot(deltaX, deltaY) < HEADER_DRAG_ACTIVATION_PX) {
          return;
        }
        // Capturing on pointerdown would retarget the close button's click to the header.
        session.activated = true;
        safeSetPointerCapture(event.currentTarget, pointerId);
        setIsHeaderDragging(true);
        tactile.trigger("dragStart");
      }
      setDragOffset({ x: session.originX + deltaX, y: session.originY + deltaY });
    },
    [tactile],
  );

  const handleHeaderPointerEnd = useCallback(
    (event: ModalPointerEvent): void => {
      const session = headerDragSessionRef.current;
      const pointerId = event.pointerId ?? 0;
      if (session === null || session.pointerId !== pointerId) {
        return;
      }
      headerDragSessionRef.current = null;
      if (!session.activated) {
        return;
      }
      safeReleasePointerCapture(event.currentTarget, pointerId);
      setIsHeaderDragging(false);
      tactile.trigger("snap");
    },
    [tactile],
  );

  const stopHeaderDragWatch = useCallback((): void => {
    stopHeaderDragWatchRef.current?.();
    stopHeaderDragWatchRef.current = null;
  }, []);

  useEffect(() => stopHeaderDragWatch, [stopHeaderDragWatch]);

  const handleHeaderPointerDown = useCallback(
    (event: ModalPointerEvent): void => {
      if (!draggable) {
        return;
      }
      const pointerId = event.pointerId ?? 0;
      headerDragSessionRef.current = {
        pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: dragOffset.x,
        originY: dragOffset.y,
        activated: false,
      };
      event.stopPropagation();

      // The pointer stays free until the press becomes a drag, so its first movement can land
      // outside the header. Follow it on the page; once captured the header receives everything.
      const header = event.currentTarget;
      stopHeaderDragWatch();
      stopHeaderDragWatchRef.current = watchUncapturedPointer(
        pointerId,
        (nativeEvent) => {
          handleHeaderPointerMove({
            clientX: nativeEvent.clientX,
            clientY: nativeEvent.clientY,
            pointerId,
            currentTarget: header,
            stopPropagation: (): void => undefined,
          });
          if (headerDragSessionRef.current?.activated !== false) {
            stopHeaderDragWatch();
          }
        },
        () => {
          stopHeaderDragWatch();
          if (headerDragSessionRef.current?.activated === false) {
            headerDragSessionRef.current = null;
          }
        },
      );
    },
    [dragOffset.x, dragOffset.y, draggable, handleHeaderPointerMove, stopHeaderDragWatch],
  );

  const handleBackdropPointerDown = useCallback((): void => {
    pointerDownInsidePanelRef.current = false;
  }, []);

  const handleBackdropClick = useCallback((): void => {
    if (pointerDownInsidePanelRef.current) {
      pointerDownInsidePanelRef.current = false;
      return;
    }
    if (closeOnBackdrop) {
      handleClose();
    }
  }, [closeOnBackdrop, handleClose]);

  const handleEscape = useCallback((): void => {
    if (closeOnEscape) {
      handleClose();
    }
  }, [closeOnEscape, handleClose]);

  const handlePanelPointerDown = useCallback(
    (event: ModalPointerEvent): void => {
      pointerDownInsidePanelRef.current = true;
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
    [swipe.handlers, swipeToDismiss],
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

  const handlePanelClick = useCallback((event: ModalPointerEvent): void => {
    pointerDownInsidePanelRef.current = false;
    event.stopPropagation();
  }, []);

  const panelStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      width: "100%",
      maxWidth,
      maxHeight: "calc(100vh - 48px)",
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
  }, [maxWidth, tokens.spacing, props.style]);

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [schemeTokens.scrim, config.defaults.sheet.backdropBlur, reducedTransparency],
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

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal + depth * 10}
      onRequestClose={handleEscape}
      visible={presence.isMounted}
    >
      <Box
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
          ...backdropBlurStyle,
          animation: backdropAnimation,
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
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
              id={props.id}
              onClick={handlePanelClick}
              onLostPointerCapture={handlePanelPointerCancel}
              onPointerCancel={handlePanelPointerCancel}
              onPointerDown={handlePanelPointerDown}
              onPointerMove={handlePanelPointerMove}
              onPointerUp={handlePanelPointerUp}
              role="dialog"
              style={{
                position: "relative",
                width: "100%",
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
                radius={tokens.radii.xl}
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
                      cursor: (() => {
                        if (!draggable) {
                          return undefined;
                        }
                        return isHeaderDragging ? "grabbing" : "grab";
                      })(),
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
                            lineHeight: `${tokens.typography.lg.lineHeight}px`,
                            fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
                            lineHeight: `${tokens.typography.sm.lineHeight}px`,
                            color: schemeTokens.foregroundMuted,
                          }}
                        >
                          {props.description}
                        </TextPrimitive>
                      ) : null}
                    </Box>
                    {showCloseButton ? (
                      <InteractiveSurface
                        accessibilityLabel="Close modal"
                        accessibilityRole="button"
                        emphasis="ghost"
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
                          lineHeight: `${tokens.typography.xs.lineHeight}px`,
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
