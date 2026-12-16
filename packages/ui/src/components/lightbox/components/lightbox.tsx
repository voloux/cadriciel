import { useCallback, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  Icon,
  MediaPrimitive,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  InteractiveSurface,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock.js";
import { usePinchPanZoom } from "../../../hooks/use-pinch-pan-zoom.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { clampLightboxZoom } from "../utils/clamp-lightbox-zoom.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { LightboxProps } from "../types/lightbox-props.js";

interface LightboxKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface LightboxPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
  readonly stopPropagation: () => void;
}

const DEFAULT_MIN_ZOOM = 1;
const DEFAULT_MAX_ZOOM = 3;
const DEFAULT_ZOOM_STEP = 0.5;

export function Lightbox(props: LightboxProps): ReactElement | null {
  const {
    open,
    onOpenChange,
    items,
    initialIndex = 0,
    index: controlledIndex,
    onIndexChange,
    minZoom = DEFAULT_MIN_ZOOM,
    maxZoom = DEFAULT_MAX_ZOOM,
    zoomStep = DEFAULT_ZOOM_STEP,
    showThumbnails,
    closeOnBackdrop = true,
    portalDisabled,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();

  useBodyScrollLock(open && items.length > 0);
  const presence = usePresence(open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const clampedInitial = Math.max(0, Math.min(items.length - 1, initialIndex));
  const [uncontrolledIndex, setUncontrolledIndex] = useState<number>(clampedInitial);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ readonly x: number; readonly y: number }>({ x: 0, y: 0 });
  const lastClickTimeRef = useRef<number>(0);
  const lastPinchDoubleTapMsRef = useRef<number>(0);
  const pointerDownInsideContentRef = useRef(false);

  const isControlledIndex = controlledIndex !== undefined;
  const rawIndex = isControlledIndex ? controlledIndex : uncontrolledIndex;
  const activeIndex = items.length > 0 ? Math.max(0, Math.min(items.length - 1, rawIndex)) : 0;

  const [slideState, setSlideState] = useState<{
    readonly prevIndex: number;
    readonly direction: "initial" | "next" | "prev";
  }>(() => ({ prevIndex: activeIndex, direction: "initial" }));

  // Each open starts from `initialIndex` at 1x; without this a reopen keeps the slide (and zoom)
  // from the previous session.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setUncontrolledIndex(clampedInitial);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setSlideState({
        prevIndex: isControlledIndex ? activeIndex : clampedInitial,
        direction: "initial",
      });
    }
  }

  let slideDirection = slideState.direction;
  if (slideState.prevIndex !== activeIndex) {
    const isWrapForward =
      slideState.prevIndex === items.length - 1 && activeIndex === 0 && items.length > 2;
    const isWrapBackward =
      slideState.prevIndex === 0 && activeIndex === items.length - 1 && items.length > 2;
    if (isWrapForward || (!isWrapBackward && activeIndex > slideState.prevIndex)) {
      slideDirection = "next";
    } else {
      slideDirection = "prev";
    }
    setSlideState({ prevIndex: activeIndex, direction: slideDirection });
  }

  const updateIndex = useCallback(
    (nextIndex: number): void => {
      if (items.length === 0) {
        return;
      }
      const wrapped = ((nextIndex % items.length) + items.length) % items.length;
      if (!isControlledIndex) {
        setUncontrolledIndex(wrapped);
      }
      setZoom(1);
      setPan({ x: 0, y: 0 });
      tactile.trigger("selection");
      if (onIndexChange !== undefined) {
        onIndexChange(wrapped);
      }
    },
    [items.length, isControlledIndex, tactile, onIndexChange],
  );

  const handleClose = useCallback((): void => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    tactile.trigger("impactLight");
    onOpenChange(false);
  }, [onOpenChange, tactile]);

  const handleNext = useCallback((): void => {
    updateIndex(activeIndex + 1);
  }, [activeIndex, updateIndex]);

  const handlePrev = useCallback((): void => {
    updateIndex(activeIndex - 1);
  }, [activeIndex, updateIndex]);

  const handleZoomIn = useCallback((): void => {
    setZoom((current) => clampLightboxZoom(current + zoomStep, minZoom, maxZoom));
    tactile.trigger("selection");
  }, [zoomStep, minZoom, maxZoom, tactile]);

  const handleZoomOut = useCallback((): void => {
    setZoom((current) => {
      const next = clampLightboxZoom(current - zoomStep, minZoom, maxZoom);
      if (next <= minZoom) {
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
    tactile.trigger("selection");
  }, [zoomStep, minZoom, maxZoom, tactile]);

  const handlePinchZoomChange = useCallback(
    (nextZoom: number): void => {
      const clamped = clampLightboxZoom(nextZoom, minZoom, maxZoom);
      setZoom(clamped);
      if (clamped <= minZoom) {
        setPan({ x: 0, y: 0 });
      }
    },
    [maxZoom, minZoom],
  );

  const handlePinchPanChange = useCallback(
    (nextX: number, nextY: number): void => {
      if (zoom > 1.01) {
        setPan({ x: nextX, y: nextY });
      }
    },
    [zoom],
  );

  const toggleZoom = useCallback((): void => {
    if (zoom > minZoom) {
      setZoom(minZoom);
      setPan({ x: 0, y: 0 });
      return;
    }
    setZoom(clampLightboxZoom(2, minZoom, maxZoom));
  }, [maxZoom, minZoom, zoom]);

  const handlePinchDoubleTap = useCallback((): void => {
    lastPinchDoubleTapMsRef.current = Date.now();
    toggleZoom();
  }, [toggleZoom]);

  const pinchPan = usePinchPanZoom({
    zoom,
    minZoom,
    maxZoom,
    panX: pan.x,
    panY: pan.y,
    onZoomChange: handlePinchZoomChange,
    onPanChange: handlePinchPanChange,
    onDoubleTap: handlePinchDoubleTap,
  });

  const isUnzoomed = zoom <= 1.01;
  const horizontalSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: isUnzoomed && items.length > 1 && !pinchPan.isPinching,
    allowPositive: true,
    allowNegative: true,
    onSwipeCommit: (dir) => {
      if (dir === -1) {
        handleNext();
      } else {
        handlePrev();
      }
    },
  });

  const verticalSwipe = useSwipeGesture({
    axis: "vertical",
    enabled: isUnzoomed && !pinchPan.isPinching,
    allowPositive: true,
    allowNegative: false,
    onSwipeCommit: () => {
      handleClose();
    },
  });

  const handleStagePointerDown = useCallback(
    (event: LightboxPointerEvent): void => {
      pointerDownInsideContentRef.current = true;
      event.stopPropagation();
      const pointerPayload = {
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      };
      pinchPan.handlers.onPointerDown(pointerPayload);
      if (isUnzoomed) {
        horizontalSwipe.handlers.onPointerDown(pointerPayload);
        verticalSwipe.handlers.onPointerDown(pointerPayload);
      }
    },
    [horizontalSwipe.handlers, isUnzoomed, pinchPan.handlers, verticalSwipe.handlers],
  );

  const handleStagePointerMove = useCallback(
    (event: LightboxPointerEvent): void => {
      const pointerPayload = {
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      };
      pinchPan.handlers.onPointerMove(pointerPayload);
      if (isUnzoomed) {
        horizontalSwipe.handlers.onPointerMove(pointerPayload);
        verticalSwipe.handlers.onPointerMove(pointerPayload);
      }
    },
    [horizontalSwipe.handlers, isUnzoomed, pinchPan.handlers, verticalSwipe.handlers],
  );

  const handleStagePointerUp = useCallback(
    (event: LightboxPointerEvent): void => {
      const pointerPayload = {
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      };
      pinchPan.handlers.onPointerUp(pointerPayload);
      horizontalSwipe.handlers.onPointerUp(pointerPayload);
      verticalSwipe.handlers.onPointerUp(pointerPayload);
    },
    [horizontalSwipe.handlers, pinchPan.handlers, verticalSwipe.handlers],
  );

  const handleStagePointerCancel = useCallback(
    (event: LightboxPointerEvent): void => {
      const pointerPayload = {
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      };
      pinchPan.handlers.onPointerCancel(pointerPayload);
      horizontalSwipe.handlers.onPointerCancel(pointerPayload);
      verticalSwipe.handlers.onPointerCancel(pointerPayload);
    },
    [horizontalSwipe.handlers, pinchPan.handlers, verticalSwipe.handlers],
  );

  const handleBackdropPointerDown = useCallback((): void => {
    pointerDownInsideContentRef.current = false;
  }, []);

  const handleBackdropClick = useCallback((): void => {
    if (pointerDownInsideContentRef.current) {
      pointerDownInsideContentRef.current = false;
      return;
    }
    if (closeOnBackdrop) {
      handleClose();
    }
  }, [closeOnBackdrop, handleClose]);

  const handleContentPointerDown = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      pointerDownInsideContentRef.current = true;
      event.stopPropagation();
    },
    [],
  );

  const handleContentClick = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      pointerDownInsideContentRef.current = false;
      event.stopPropagation();
    },
    [],
  );

  const handleStageClick = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      pointerDownInsideContentRef.current = false;
      event.stopPropagation();
      const now = Date.now();
      const doubleTapWindowMs = config.interaction.gestures.doubleTapWindowMs;
      if (now - lastPinchDoubleTapMsRef.current <= doubleTapWindowMs) {
        // The pointer-level double tap already toggled zoom for this gesture; toggling again on
        // its trailing click would cancel it out.
        lastClickTimeRef.current = 0;
        return;
      }
      if (now - lastClickTimeRef.current <= doubleTapWindowMs) {
        lastClickTimeRef.current = 0;
        toggleZoom();
        return;
      }
      lastClickTimeRef.current = now;
    },
    [config.interaction.gestures.doubleTapWindowMs, toggleZoom],
  );

  const handleKeyDown = useCallback(
    (event: LightboxKeyEvent): void => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        if (isRtl) {
          handlePrev();
        } else {
          handleNext();
        }
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        if (isRtl) {
          handleNext();
        } else {
          handlePrev();
        }
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        event.stopPropagation();
        handleZoomIn();
        return;
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        event.stopPropagation();
        handleZoomOut();
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        event.stopPropagation();
        setZoom(minZoom);
        setPan({ x: 0, y: 0 });
        tactile.trigger("snap");
      }
    },
    [isRtl, handleNext, handlePrev, handleZoomIn, handleZoomOut, minZoom, tactile],
  );

  const overlayFg =
    scheme === "dark" ? schemeTokens.ramps.neutral.step12 : schemeTokens.ramps.neutral.onSolid;

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
        scrim: "rgba(9, 9, 11, 0.92)",
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [config.defaults.sheet.backdropBlur, reducedTransparency],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    let animation: string | undefined;
    if (!isMotionReduced) {
      animation = isExiting
        ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
    }
    const base: PrimitiveStyle = {
      position: "fixed",
      inset: 0,
      zIndex: config.layout.zIndex.modal,
      display: "flex",
      flexDirection: "column",
      ...backdropBlurStyle,
      color: overlayFg,
      animation,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [config.layout.zIndex.modal, backdropBlurStyle, overlayFg, isMotionReduced, isExiting, style]);

  const safeAreaEdges: ReadonlyArray<"top" | "bottom"> =
    config.layout.safeArea === "none" ? [] : ["top", "bottom"];

  if (!presence.isMounted || items.length === 0) {
    return null;
  }

  const currentItem = items[activeIndex];
  if (currentItem === undefined) {
    return null;
  }

  const shouldShowThumbnails = showThumbnails ?? items.length > 1;
  const zoomPercent = `${Math.round(zoom * 100)}%`;

  let slideAnimation: string | undefined;
  if (!isMotionReduced) {
    if (slideDirection === "next") {
      slideAnimation =
        "vx-slide-left var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    } else if (slideDirection === "prev") {
      slideAnimation =
        "vx-slide-right var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    } else {
      slideAnimation =
        "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
  }

  return (
    <PortalPrimitive
      disabled={portalDisabled}
      layer={config.layout.zIndex.modal}
      onRequestClose={handleClose}
      visible={presence.isMounted}
    >
      <Box
        id={id}
        onClick={handleBackdropClick}
        onKeyDown={handleKeyDown}
        onPointerDown={handleBackdropPointerDown}
        ref={ref}
        style={rootStyle}
        testId={testId}
      >
        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={handleClose}
          restoreFocus
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            width: "100%",
            height: "100%",
            outline: "none",
          }}
          trapped
        >
          <SafeAreaPrimitive
            edges={safeAreaEdges}
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              width: "100%",
              height: "100%",
            }}
          >
            <Box
              ariaLabel={ariaLabel ?? "Media viewer"}
              ariaModal
              role="dialog"
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                width: "100%",
                height: "100%",
                justifyContent: "space-between",
              }}
              testId={testId !== undefined ? `${testId}-dialog` : undefined}
            >
              <Box
                onClick={handleContentClick}
                onPointerDown={handleContentPointerDown}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingInline: tokens.spacing["4"] ?? 16,
                  paddingBlock: tokens.spacing["3"] ?? 12,
                }}
              >
                <Box ariaLive="polite" style={{ display: "inline-flex" }}>
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.medium),
                      fontVariantNumeric: "tabular-nums",
                      color: overlayFg,
                    }}
                    testId={testId !== undefined ? `${testId}-counter` : undefined}
                  >
                    {`${activeIndex + 1} / ${items.length}`}
                  </TextPrimitive>
                </Box>

                <Box
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["2"] ?? 8,
                  }}
                >
                  <InteractiveSurface
                    accessibilityLabel="Zoom out"
                    accessibilityRole="button"
                    disabled={zoom <= minZoom}
                    emphasis="solid"
                    onPress={handleZoomOut}
                    radius={tokens.radii.full}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 36,
                      height: 36,
                      padding: 0,
                    }}
                    testID={testId !== undefined ? `${testId}-zoom-out` : undefined}
                    tier="floating"
                    tone="neutral"
                  >
                    <TextPrimitive
                      as="span"
                      style={{ display: "inline-flex", alignItems: "center" }}
                    >
                      <Icon name="dash-lg" size={16} />
                    </TextPrimitive>
                  </InteractiveSurface>

                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontVariantNumeric: "tabular-nums",
                      color: overlayFg,
                      minWidth: 44,
                      textAlign: "center",
                    }}
                    testId={testId !== undefined ? `${testId}-zoom-level` : undefined}
                  >
                    {zoomPercent}
                  </TextPrimitive>

                  <InteractiveSurface
                    accessibilityLabel="Zoom in"
                    accessibilityRole="button"
                    disabled={zoom >= maxZoom}
                    emphasis="solid"
                    onPress={handleZoomIn}
                    radius={tokens.radii.full}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 36,
                      height: 36,
                      padding: 0,
                    }}
                    testID={testId !== undefined ? `${testId}-zoom-in` : undefined}
                    tier="floating"
                    tone="neutral"
                  >
                    <TextPrimitive
                      as="span"
                      style={{ display: "inline-flex", alignItems: "center" }}
                    >
                      <Icon name="plus-lg" size={16} />
                    </TextPrimitive>
                  </InteractiveSurface>

                  <InteractiveSurface
                    accessibilityLabel="Close media viewer"
                    accessibilityRole="button"
                    emphasis="solid"
                    onPress={handleClose}
                    radius={tokens.radii.full}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 36,
                      height: 36,
                      padding: 0,
                    }}
                    testID={testId !== undefined ? `${testId}-close` : undefined}
                    tier="floating"
                    tone="neutral"
                  >
                    <TextPrimitive
                      as="span"
                      style={{ display: "inline-flex", alignItems: "center" }}
                    >
                      <Icon name="x-lg" size={16} />
                    </TextPrimitive>
                  </InteractiveSurface>
                </Box>
              </Box>

              <Box
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  flex: 1,
                  overflow: "hidden",
                  paddingInline: tokens.spacing["4"] ?? 16,
                }}
              >
                {items.length > 1 ? (
                  <Box
                    onClick={handleContentClick}
                    onPointerDown={handleContentPointerDown}
                    style={{
                      position: "absolute",
                      insetInlineStart: tokens.spacing["4"] ?? 16,
                      zIndex: 2,
                    }}
                  >
                    <InteractiveSurface
                      accessibilityLabel="Previous item"
                      accessibilityRole="button"
                      emphasis="solid"
                      onPress={handlePrev}
                      radius={tokens.radii.full}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 40,
                        height: 40,
                        padding: 0,
                      }}
                      testID={testId !== undefined ? `${testId}-prev` : undefined}
                      tier="floating"
                      tone="neutral"
                    >
                      <TextPrimitive
                        as="span"
                        style={{ display: "inline-flex", alignItems: "center" }}
                      >
                        <Icon name={isRtl ? "chevron-right" : "chevron-left"} size={20} />
                      </TextPrimitive>
                    </InteractiveSurface>
                  </Box>
                ) : null}

                <Box
                  onClick={handleStageClick}
                  onLostPointerCapture={handleStagePointerCancel}
                  onPointerCancel={handleStagePointerCancel}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onWheel={pinchPan.handlers.onWheel}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    maxWidth: "84%",
                    maxHeight: "74vh",
                    overflow: "hidden",
                    touchAction: "none",
                    cursor: (() => {
                      if (zoom <= 1.01) {
                        return undefined;
                      }
                      return pinchPan.isPanning ? "grabbing" : "grab";
                    })(),
                  }}
                  testId={testId !== undefined ? `${testId}-stage` : undefined}
                >
                  <Box
                    style={{
                      transform: `translate3d(${String(pan.x + horizontalSwipe.offsetPx)}px, ${String(pan.y + verticalSwipe.offsetPx)}px, 0) scale(${String(zoom)})`,
                      transition:
                        !isMotionReduced &&
                        !pinchPan.isPanning &&
                        !pinchPan.isPinching &&
                        !horizontalSwipe.isSwiping &&
                        !verticalSwipe.isSwiping
                          ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                          : undefined,
                    }}
                  >
                    <Box
                      key={activeIndex}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        animation: slideAnimation,
                      }}
                    >
                      <MediaPrimitive
                        alt={currentItem.alt}
                        objectFit="contain"
                        src={currentItem.src}
                        style={{
                          maxWidth: "100%",
                          maxHeight: "70vh",
                          borderRadius: tokens.radii.md,
                        }}
                        testId={testId !== undefined ? `${testId}-image` : undefined}
                      />
                    </Box>
                  </Box>
                </Box>

                {items.length > 1 ? (
                  <Box
                    onClick={handleContentClick}
                    onPointerDown={handleContentPointerDown}
                    style={{
                      position: "absolute",
                      insetInlineEnd: tokens.spacing["4"] ?? 16,
                      zIndex: 2,
                    }}
                  >
                    <InteractiveSurface
                      accessibilityLabel="Next item"
                      accessibilityRole="button"
                      emphasis="solid"
                      onPress={handleNext}
                      radius={tokens.radii.full}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 40,
                        height: 40,
                        padding: 0,
                      }}
                      testID={testId !== undefined ? `${testId}-next` : undefined}
                      tier="floating"
                      tone="neutral"
                    >
                      <TextPrimitive
                        as="span"
                        style={{ display: "inline-flex", alignItems: "center" }}
                      >
                        <Icon name={isRtl ? "chevron-left" : "chevron-right"} size={20} />
                      </TextPrimitive>
                    </InteractiveSurface>
                  </Box>
                ) : null}
              </Box>

              <Box
                onClick={handleContentClick}
                onPointerDown={handleContentPointerDown}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: tokens.spacing["2.5"] ?? 10,
                  paddingInline: tokens.spacing["4"] ?? 16,
                  paddingBottom: tokens.spacing["4"] ?? 16,
                }}
              >
                {currentItem.caption !== undefined ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${tokens.typography.sm.lineHeight}px`,
                      color: overlayFg,
                      textAlign: "center",
                    }}
                    testId={testId !== undefined ? `${testId}-caption` : undefined}
                  >
                    {currentItem.caption}
                  </TextPrimitive>
                ) : null}

                {shouldShowThumbnails ? (
                  <Box
                    ariaLabel="Thumbnails"
                    ariaOrientation="horizontal"
                    role="tablist"
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: tokens.spacing["2"] ?? 8,
                      paddingBlock: 6,
                      overflowX: "auto",
                      maxWidth: "100%",
                    }}
                    testId={testId !== undefined ? `${testId}-filmstrip` : undefined}
                  >
                    {items.map((item, idx) => {
                      const isActive = idx === activeIndex;
                      const thumbKey = item.id ?? `${item.src}-${idx}`;
                      return (
                        <PressablePrimitive
                          ariaLabel={item.alt}
                          ariaSelected={isActive}
                          key={thumbKey}
                          onPress={() => {
                            updateIndex(idx);
                          }}
                          role="tab"
                          style={{
                            padding: 0,
                            margin: 0,
                            width: 48,
                            height: 48,
                            boxSizing: "border-box",
                            borderRadius: tokens.radii.sm,
                            overflow: "hidden",
                            borderWidth: 2,
                            borderStyle: "solid",
                            borderColor: isActive
                              ? schemeTokens.ramps.brand.step9
                              : schemeTokens.borderSubtle,
                            opacity: isActive ? 1 : 0.65,
                            backgroundColor: "transparent",
                            flexShrink: 0,
                            transform: isActive && !isMotionReduced ? "scale(1.06)" : "scale(1)",
                            transition: !isMotionReduced
                              ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                              : undefined,
                          }}
                          testId={testId !== undefined ? `${testId}-thumbnail-${idx}` : undefined}
                          type="button"
                        >
                          <MediaPrimitive
                            alt={item.alt}
                            height={48}
                            objectFit="cover"
                            src={item.thumbnailSrc ?? item.src}
                            width={48}
                          />
                        </PressablePrimitive>
                      );
                    })}
                  </Box>
                ) : null}
              </Box>
            </Box>
          </SafeAreaPrimitive>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
