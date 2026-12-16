import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { computeRubberBandOffset, projectSnapVelocity, resolveDetentIndex } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
  useViewport,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { defaultBottomSheetDetents } from "../constants/default-bottom-sheet-detents.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BottomSheetProps } from "../types/bottom-sheet-props.js";

interface SheetPointerEvent {
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
  readonly stopPropagation: () => void;
}

interface SheetKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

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

function isScrollContainerAtTop(node: unknown): boolean {
  if (typeof node === "object" && node !== null && "scrollTop" in node) {
    const { scrollTop } = node;
    if (typeof scrollTop === "number") {
      return scrollTop <= 0;
    }
  }
  return true;
}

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
  const gesturesConfig = config.interaction.gestures;

  useBodyScrollLock(props.open);
  const presence = usePresence(props.open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();
  const pointerDownInsidePanelRef = useRef(false);
  const contentScrollRef = useRef<unknown>(null);
  const atBoundaryRef = useRef(false);

  const detents =
    props.detents !== undefined && props.detents.length > 0
      ? props.detents
      : defaultBottomSheetDetents;

  const clampedInitialIndex = Math.max(
    0,
    Math.min(detents.length - 1, props.initialDetentIndex ?? 0),
  );

  const [detentIndex, setDetentIndex] = useState(clampedInitialIndex);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{
    readonly y: number;
    readonly timestampMs: number;
    readonly fromContent: boolean;
  } | null>(null);
  const didDragRef = useRef(false);
  const stopPendingDragWatchRef = useRef<(() => void) | null>(null);
  const pointerMoveHandlerRef = useRef<((event: SheetPointerEvent) => void) | null>(null);

  const { onOpenChange, onDetentChange } = props;
  const closeOnBackdrop = props.closeOnBackdrop !== false;
  const shouldBlurBackdrop = props.backdropBlur ?? config.defaults.sheet.backdropBlur;

  const safeDetentIndex = Math.max(0, Math.min(detents.length - 1, detentIndex));
  const activeDetent = detents[safeDetentIndex] ?? 0.5;
  const viewportHeight = viewport.height > 0 ? viewport.height : 800;
  const sheetHeightPx = Math.round(viewportHeight * activeDetent);

  const handleClose = useCallback((): void => {
    setDragOffsetY(0);
    setIsDragging(false);
    tactile.trigger("impactMedium");
    if (onOpenChange !== undefined) {
      onOpenChange(false);
    }
  }, [onOpenChange, tactile]);

  const commitDetentIndex = useCallback(
    (nextIndex: number): void => {
      const clamped = Math.max(0, Math.min(detents.length - 1, nextIndex));
      setDetentIndex(clamped);
      if (clamped === 0 || clamped === detents.length - 1) {
        tactile.trigger("boundary");
      } else {
        tactile.trigger("selection");
      }
      if (onDetentChange !== undefined) {
        onDetentChange(clamped);
      }
    },
    [detents.length, onDetentChange, tactile],
  );

  const handleCycleDetent = useCallback((): void => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    const nextIndex = (safeDetentIndex + 1) % detents.length;
    commitDetentIndex(nextIndex);
  }, [safeDetentIndex, detents.length, commitDetentIndex]);

  const handleGrabKeyDown = useCallback(
    (event: SheetKeyEvent): void => {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        commitDetentIndex(safeDetentIndex + 1);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (safeDetentIndex === 0) {
          handleClose();
          return;
        }
        commitDetentIndex(safeDetentIndex - 1);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        commitDetentIndex(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        commitDetentIndex(detents.length - 1);
      }
    },
    [safeDetentIndex, detents.length, commitDetentIndex, handleClose],
  );

  const stopPendingDragWatch = useCallback((): void => {
    stopPendingDragWatchRef.current?.();
    stopPendingDragWatchRef.current = null;
  }, []);

  useEffect(() => stopPendingDragWatch, [stopPendingDragWatch]);

  const startSheetDrag = useCallback(
    (event: SheetPointerEvent, fromContent: boolean): void => {
      if (!gesturesConfig.enabled) {
        return;
      }
      if (fromContent && !isScrollContainerAtTop(contentScrollRef.current)) {
        return;
      }
      // Capture is deferred to the first real drag movement: capturing here would retarget the
      // click away from the handle button and from any control inside the sheet content.
      didDragRef.current = false;
      atBoundaryRef.current = false;
      dragStartRef.current = { y: event.clientY, timestampMs: Date.now(), fromContent };

      // Until then the pointer is free, and its first movement can land outside the zone the
      // press started in (the handle is only a few pixels tall). Follow it on the page; once the
      // zone has captured the pointer its own handlers receive everything.
      const zone = event.currentTarget;
      const pointerId = event.pointerId ?? 0;
      stopPendingDragWatch();
      stopPendingDragWatchRef.current = watchUncapturedPointer(
        pointerId,
        (nativeEvent) => {
          pointerMoveHandlerRef.current?.({
            clientY: nativeEvent.clientY,
            pointerId,
            currentTarget: zone,
            stopPropagation: (): void => undefined,
          });
          if (didDragRef.current || dragStartRef.current === null) {
            stopPendingDragWatch();
          }
        },
        () => {
          stopPendingDragWatch();
          if (!didDragRef.current) {
            dragStartRef.current = null;
          }
        },
      );
    },
    [gesturesConfig.enabled, stopPendingDragWatch],
  );

  const handlePointerDown = useCallback(
    (event: SheetPointerEvent): void => {
      startSheetDrag(event, false);
    },
    [startSheetDrag],
  );

  const handleContentPointerDown = useCallback(
    (event: SheetPointerEvent): void => {
      startSheetDrag(event, true);
    },
    [startSheetDrag],
  );

  const handlePointerMove = useCallback(
    (event: SheetPointerEvent): void => {
      const start = dragStartRef.current;
      if (start === null) {
        return;
      }
      const deltaY = event.clientY - start.y;
      if (start.fromContent && deltaY < 0 && !isScrollContainerAtTop(contentScrollRef.current)) {
        dragStartRef.current = null;
        setIsDragging(false);
        setDragOffsetY(0);
        return;
      }
      if (!didDragRef.current) {
        if (Math.abs(deltaY) <= 4) {
          return;
        }
        didDragRef.current = true;
        setIsDragging(true);
        safeSetPointerCapture(event.currentTarget, event.pointerId);
      }
      const minDetent = detents[0] ?? 0.35;
      const maxDetent = detents.at(-1) ?? 0.9;
      const candidateFraction = activeDetent - deltaY / viewportHeight;

      if (candidateFraction > maxDetent) {
        if (!atBoundaryRef.current) {
          atBoundaryRef.current = true;
          tactile.trigger("boundary");
        }
        if (gesturesConfig.rubberBand) {
          const overscrollPx = (candidateFraction - maxDetent) * viewportHeight;
          setDragOffsetY(-Math.log1p(Math.abs(overscrollPx)) * 12);
        } else {
          setDragOffsetY((activeDetent - maxDetent) * viewportHeight);
        }
        return;
      }

      if (candidateFraction < minDetent) {
        if (!atBoundaryRef.current) {
          atBoundaryRef.current = true;
          tactile.trigger("boundary");
        }
        if (gesturesConfig.rubberBand) {
          const overscrollPx = (minDetent - candidateFraction) * viewportHeight;
          const damped = computeRubberBandOffset({
            overscrollDistance: overscrollPx,
            dimension: sheetHeightPx,
          });
          setDragOffsetY(damped);
        } else {
          setDragOffsetY((activeDetent - minDetent) * viewportHeight);
        }
        return;
      }

      atBoundaryRef.current = false;
      setDragOffsetY(deltaY);
    },
    [detents, activeDetent, viewportHeight, sheetHeightPx, gesturesConfig.rubberBand, tactile],
  );

  useEffect(() => {
    pointerMoveHandlerRef.current = handlePointerMove;
  }, [handlePointerMove]);

  const handlePointerUp = useCallback(
    (event: SheetPointerEvent): void => {
      safeReleasePointerCapture(event.currentTarget, event.pointerId);
      const start = dragStartRef.current;
      dragStartRef.current = null;
      atBoundaryRef.current = false;
      setIsDragging(false);
      if (start === null || !didDragRef.current) {
        return;
      }
      // `didDragRef` exists to swallow the click a mouse drag ends with. That click is dispatched
      // right after this pointerup, so re-arm afterwards; otherwise a drag that produced no click
      // (touch, captured pointer, drag by the header) swallowed the next real handle activation.
      setTimeout(() => {
        didDragRef.current = false;
      }, 0);

      const deltaY = event.clientY - start.y;
      const elapsedSec = Math.max(0.016, (Date.now() - start.timestampMs) / 1000);
      const velocityPxPerSec = deltaY / elapsedSec;
      const velocityFractionPerSec = -(deltaY / viewportHeight) / elapsedSec;
      const currentFraction = activeDetent - deltaY / viewportHeight;

      const projectedFraction = projectSnapVelocity({
        position: currentFraction,
        velocity: velocityFractionPerSec,
      });

      const minDetent = detents[0] ?? 0.35;
      const meetsSwipeDismiss =
        safeDetentIndex === 0 &&
        (deltaY >= gesturesConfig.swipeThresholdPx ||
          velocityPxPerSec >= gesturesConfig.swipeVelocityPxPerSec);

      if (projectedFraction < minDetent * 0.45 || meetsSwipeDismiss) {
        handleClose();
        return;
      }

      const resolved = resolveDetentIndex({
        detents,
        position: currentFraction,
        velocity: velocityFractionPerSec,
      });
      setDragOffsetY(0);
      if (resolved >= 0) {
        commitDetentIndex(resolved);
      }
    },
    [
      viewportHeight,
      activeDetent,
      detents,
      safeDetentIndex,
      gesturesConfig.swipeThresholdPx,
      gesturesConfig.swipeVelocityPxPerSec,
      handleClose,
      commitDetentIndex,
    ],
  );

  const handlePointerCancel = useCallback((event: SheetPointerEvent): void => {
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
    dragStartRef.current = null;
    didDragRef.current = false;
    setIsDragging(false);
    setDragOffsetY(0);
  }, []);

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

  const handleSheetPointerDown = useCallback((event: SheetPointerEvent): void => {
    pointerDownInsidePanelRef.current = true;
    event.stopPropagation();
  }, []);

  const handleSheetClick = useCallback((event: SheetPointerEvent): void => {
    pointerDownInsidePanelRef.current = false;
    event.stopPropagation();
  }, []);

  const panelStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      width: "100%",
      height: `${Math.round(activeDetent * 100)}vh`,
      maxHeight: "95vh",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      borderWidth: 0,
      borderTopWidth: 1,
      borderTopStyle: "solid",
      borderTopColor: schemeTokens.borderSubtle,
      overflow: "hidden",
      boxSizing: "border-box",
      transition:
        isDragging || isMotionReduced
          ? "none"
          : "height var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    activeDetent,
    isDragging,
    isMotionReduced,
    schemeTokens.borderSubtle,
    tokens.spacing,
    props.style,
  ]);

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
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
      onRequestClose={handleClose}
      visible={presence.isMounted}
    >
      <Box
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
          ...backdropBlurStyle,
          animation: backdropAnimation,
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={handleClose}
          restoreFocus
          style={{ width: "100%", maxWidth: 640, outline: "none" }}
          testId={props.testId !== undefined ? `${props.testId}-focus-scope` : undefined}
          trapped
        >
          <Box
            style={{
              width: "100%",
              transform: `translate3d(0, ${String(dragOffsetY)}px, 0)`,
              transition:
                isDragging || isMotionReduced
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
                padding={tokens.spacing["5"] ?? 20}
                radius={tokens.radii.xl}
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
                    cursor: isDragging ? "grabbing" : "grab",
                    touchAction: "none",
                    flexShrink: 0,
                  }}
                >
                  <PressablePrimitive
                    ariaLabel={`Resize sheet (${Math.round(activeDetent * 100)}%)`}
                    onKeyDown={handleGrabKeyDown}
                    onPress={handleCycleDetent}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 48,
                      height: 16,
                      padding: 0,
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
                        width: isDragging ? 56 : 40,
                        height: 4,
                        borderRadius: tokens.radii.full,
                        backgroundColor: isDragging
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
                ) : null}

                <Box
                  onLostPointerCapture={handlePointerCancel}
                  onPointerCancel={handlePointerCancel}
                  onPointerDown={handleContentPointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  ref={contentScrollRef}
                  style={{ flex: 1, minHeight: 0, overflowY: "auto" }}
                >
                  <SafeAreaPrimitive edges={safeAreaEdges}>{props.children}</SafeAreaPrimitive>
                </Box>
              </SurfaceFrame>
            </Box>
          </Box>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
