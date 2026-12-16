import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { computeRubberBandOffset, projectSnapVelocity, resolveAxisLock } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { isEditableKeyTarget } from "../utils/is-editable-key-target.js";
import { resolveCarouselIndex } from "../utils/resolve-carousel-index.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CarouselProps } from "../types/carousel-props.js";

interface CarouselKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface CarouselPointerEvent {
  readonly clientX: number;
  readonly clientY?: number | undefined;
  readonly button: number;
  readonly buttons?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

interface CarouselWheelEvent {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly preventDefault?: (() => void) | undefined;
}

interface CarouselDragState {
  readonly x: number;
  readonly y: number;
  readonly pointerId: number | undefined;
  axisLock: "none" | "horizontal" | "vertical";
  captured: boolean;
  hitBoundary: boolean;
  lastX: number;
  lastTime: number;
  velocityPxPerSec: number;
}

const WHEEL_NAV_COOLDOWN_MS = 280;
const WHEEL_NAV_MIN_DELTA_X = 24;

const CAROUSEL_SNAP_TRANSITION =
  "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";

function applyTrackStyle(node: unknown, transform: string, transition: string): void {
  if (typeof node === "object" && node !== null && "style" in node) {
    const styleObj: unknown = node.style;
    if (typeof styleObj === "object" && styleObj !== null) {
      Reflect.set(styleObj, "transform", transform);
      Reflect.set(styleObj, "transition", transition);
    }
  }
}

export function Carousel(props: CarouselProps): ReactElement {
  const {
    slides,
    initialIndex = 0,
    index: controlledIndex,
    onIndexChange,
    loop = false,
    autoPlayMs,
    showControls = true,
    showIndicators = true,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const dirSign = isRtl ? -1 : 1;
  const gesturesConfig = config.interaction.gestures;
  const gesturesEnabled = gesturesConfig.enabled;
  const tactile = useTactileFeedback();

  const clampedInitial = resolveCarouselIndex(initialIndex, slides.length, false);
  const [uncontrolledIndex, setUncontrolledIndex] = useState<number>(clampedInitial);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [prevHovered, setPrevHovered] = useState(false);
  const [prevPressed, setPrevPressed] = useState(false);
  const [prevFocused, setPrevFocused] = useState(false);
  const [nextHovered, setNextHovered] = useState(false);
  const [nextPressed, setNextPressed] = useState(false);
  const [nextFocused, setNextFocused] = useState(false);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  const controlRestBg = formatColorWithAlpha(parseColorToOklch(schemeTokens.canvas), 0.82);
  const controlHoverBg = schemeTokens.canvas;
  const controlShadow =
    scheme === "dark" ? "0 2px 8px rgba(0, 0, 0, 0.4)" : "0 2px 8px rgba(0, 0, 0, 0.12)";
  const trackRef = useRef<unknown>(null);
  const dragStartRef = useRef<CarouselDragState | null>(null);
  const lastWheelNavMsRef = useRef<number>(0);

  const isControlled = controlledIndex !== undefined;
  const rawIndex = isControlled ? controlledIndex : uncontrolledIndex;
  const activeIndex = resolveCarouselIndex(rawIndex, slides.length, false);
  const isPaused = hovered || focused;
  const isAutoRotating =
    !reducedMotion && autoPlayMs !== undefined && autoPlayMs > 0 && slides.length > 1 && !isPaused;
  const baseTranslatePct = (isRtl ? 1 : -1) * activeIndex * 100;

  const goToIndex = useCallback(
    (targetIndex: number, useLoop: boolean): void => {
      if (slides.length === 0) {
        return;
      }
      const nextIndex = resolveCarouselIndex(targetIndex, slides.length, useLoop);
      if (nextIndex === activeIndex) {
        if (!useLoop && targetIndex !== activeIndex) {
          tactile.trigger("boundary");
        }
        return;
      }
      if (!isControlled) {
        setUncontrolledIndex(nextIndex);
      }
      tactile.trigger("selection");
      if (onIndexChange !== undefined) {
        onIndexChange(nextIndex);
      }
    },
    [slides.length, activeIndex, isControlled, tactile, onIndexChange],
  );

  const handleNext = useCallback((): void => {
    goToIndex(activeIndex + 1, loop);
  }, [activeIndex, loop, goToIndex]);

  const handlePrev = useCallback((): void => {
    goToIndex(activeIndex - 1, loop);
  }, [activeIndex, loop, goToIndex]);

  useEffect(() => {
    if (!isAutoRotating) {
      return undefined;
    }
    const timer = setInterval(() => {
      goToIndex(activeIndex + 1, true);
    }, autoPlayMs);
    return () => {
      clearInterval(timer);
    };
  }, [isAutoRotating, autoPlayMs, activeIndex, goToIndex]);

  const handleTrackPointerDown = useCallback(
    (event: CarouselPointerEvent): void => {
      if (!gesturesEnabled || slides.length <= 1 || event.button !== 0) {
        return;
      }
      const now = Date.now();
      dragStartRef.current = {
        x: event.clientX,
        y: event.clientY ?? 0,
        pointerId: event.pointerId,
        axisLock: "none",
        captured: false,
        hitBoundary: false,
        lastX: event.clientX,
        lastTime: now,
        velocityPxPerSec: 0,
      };
    },
    [gesturesEnabled, slides.length],
  );

  const handleTrackPointerMove = useCallback(
    (event: CarouselPointerEvent): void => {
      const start = dragStartRef.current;
      if (!gesturesEnabled || start === null) {
        return;
      }
      if (!start.captured && event.pointerType !== "touch" && event.buttons === 0) {
        // The press ended somewhere that never delivered pointerup to the track; without
        // this the next hover would drag the slides around with no button held.
        dragStartRef.current = null;
        return;
      }

      const rawDx = event.clientX - start.x;
      const rawDy = (event.clientY ?? start.y) - start.y;
      const nextLock = resolveAxisLock({ dx: rawDx, dy: rawDy, currentLock: start.axisLock });
      start.axisLock = nextLock;

      if (nextLock !== "horizontal") {
        return;
      }

      if (!start.captured) {
        start.captured = true;
        safeSetPointerCapture(event.currentTarget, start.pointerId);
      }

      const now = Date.now();
      const dtSec = Math.max(0.008, (now - start.lastTime) / 1000);
      start.velocityPxPerSec = (event.clientX - start.lastX) / dtSec;
      start.lastX = event.clientX;
      start.lastTime = now;

      const logicalDelta = rawDx * dirSign;
      const isOverDraggingStart = !loop && activeIndex === 0 && logicalDelta > 0;
      const isOverDraggingEnd = !loop && activeIndex === slides.length - 1 && logicalDelta < 0;

      let effectiveLogicalOffset = logicalDelta;
      if (isOverDraggingStart || isOverDraggingEnd) {
        if (!start.hitBoundary) {
          start.hitBoundary = true;
          tactile.trigger("boundary");
        }
        effectiveLogicalOffset = gesturesConfig.rubberBand
          ? computeRubberBandOffset({ overscrollDistance: logicalDelta, dimension: 160 })
          : 0;
      } else {
        start.hitBoundary = false;
      }

      const visualOffset = effectiveLogicalOffset * dirSign;
      applyTrackStyle(
        trackRef.current,
        `translate3d(calc(${String(baseTranslatePct)}% + ${String(visualOffset)}px), 0, 0)`,
        "none",
      );
    },
    [
      activeIndex,
      baseTranslatePct,
      dirSign,
      gesturesConfig.rubberBand,
      gesturesEnabled,
      loop,
      slides.length,
      tactile,
    ],
  );

  const handleTrackPointerCancel = useCallback(
    (event: CarouselPointerEvent): void => {
      const start = dragStartRef.current;
      try {
        if (start?.captured === true) {
          safeReleasePointerCapture(event.currentTarget, start.pointerId);
        }
      } finally {
        dragStartRef.current = null;
        applyTrackStyle(
          trackRef.current,
          `translate3d(${String(baseTranslatePct)}%, 0, 0)`,
          reducedMotion ? "none" : CAROUSEL_SNAP_TRANSITION,
        );
      }
    },
    [baseTranslatePct, reducedMotion],
  );

  const handleTrackPointerUp = useCallback(
    (event: CarouselPointerEvent): void => {
      const start = dragStartRef.current;
      if (start === null) {
        return;
      }
      const wasHorizontal = start.axisLock === "horizontal";
      let projected = 0;
      try {
        if (wasHorizontal) {
          const logicalDelta = (event.clientX - start.x) * dirSign;
          projected = projectSnapVelocity({
            position: logicalDelta,
            velocity: start.velocityPxPerSec * dirSign,
            decelerationRate: 0.992,
          });
        }
      } finally {
        if (start.captured) {
          safeReleasePointerCapture(event.currentTarget, start.pointerId);
        }
        dragStartRef.current = null;
        applyTrackStyle(
          trackRef.current,
          `translate3d(${String(baseTranslatePct)}%, 0, 0)`,
          reducedMotion ? "none" : CAROUSEL_SNAP_TRANSITION,
        );
      }
      if (!wasHorizontal) {
        return;
      }
      const commitThreshold = Math.min(40, gesturesConfig.swipeThresholdPx);
      if (projected <= -commitThreshold) {
        handleNext();
      } else if (projected >= commitThreshold) {
        handlePrev();
      }
    },
    [
      baseTranslatePct,
      dirSign,
      gesturesConfig.swipeThresholdPx,
      handleNext,
      handlePrev,
      reducedMotion,
    ],
  );

  const handleTrackWheel = useCallback(
    (event: CarouselWheelEvent): void => {
      if (!gesturesEnabled || slides.length <= 1) {
        return;
      }
      if (
        Math.abs(event.deltaX) <= Math.abs(event.deltaY) ||
        Math.abs(event.deltaX) < WHEEL_NAV_MIN_DELTA_X
      ) {
        return;
      }
      const now = Date.now();
      if (now - lastWheelNavMsRef.current < WHEEL_NAV_COOLDOWN_MS) {
        return;
      }
      lastWheelNavMsRef.current = now;
      event.preventDefault?.();
      const logicalWheel = event.deltaX * dirSign;
      if (logicalWheel > 0) {
        handleNext();
      } else {
        handlePrev();
      }
    },
    [dirSign, gesturesEnabled, handleNext, handlePrev, slides.length],
  );

  const handlePointerEnter = useCallback((): void => {
    setHovered(true);
  }, []);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(true);
  }, []);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  const handleKeyDown = useCallback(
    (event: CarouselKeyEvent): void => {
      if (isEditableKeyTarget(event)) {
        // Text fields and selects inside a slide keep their own arrow / Home / End keys.
        return;
      }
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
      if (event.key === "Home") {
        event.preventDefault();
        event.stopPropagation();
        goToIndex(0, false);
        return;
      }
      if (event.key === "End" && slides.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        goToIndex(slides.length - 1, false);
      }
    },
    [isRtl, handleNext, handlePrev, goToIndex, slides.length],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      width: "100%",
      outline: "none",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [tokens.spacing, style]);

  const canGoPrev = slides.length > 1 && (loop || activeIndex > 0);
  const canGoNext = slides.length > 1 && (loop || activeIndex < slides.length - 1);
  const prevMotion = usePressMotion({
    pressed: prevPressed,
    hovered: prevHovered,
    disabled: !canGoPrev,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const nextMotion = usePressMotion({
    pressed: nextPressed,
    hovered: nextHovered,
    disabled: !canGoNext,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const liveMessage =
    slides.length > 0 ? `Slide ${String(activeIndex + 1)} of ${String(slides.length)}` : "";

  return (
    <Box
      ariaLabel={ariaLabel ?? "Carousel"}
      as="section"
      id={id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      ref={ref}
      role="region"
      style={rootStyle}
      tabIndex={0}
      testId={testId}
    >
      <SurfaceFrame
        emphasis="outline"
        radius={tokens.radii.lg}
        style={{
          position: "relative",
          overflow: "hidden",
          width: "100%",
          minHeight: 160,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        tier="raised"
        tone="neutral"
      >
        {showControls && slides.length > 1 ? (
          <MotionView
            opacity={prevMotion.opacity}
            scale={prevMotion.scale}
            style={{
              position: "absolute",
              insetInlineStart: tokens.spacing["3"] ?? 12,
              zIndex: 2,
              display: "inline-flex",
            }}
            tier="micro"
            translateY={prevMotion.translateY}
          >
            <PressablePrimitive
              ariaLabel="Previous slide"
              disabled={!canGoPrev}
              onBlur={() => {
                setPrevFocused(false);
              }}
              onFocus={() => {
                if (canGoPrev && focusModality.shouldShowFocusRing()) {
                  setPrevFocused(true);
                }
              }}
              onHoverIn={() => {
                if (canGoPrev) {
                  setPrevHovered(true);
                }
              }}
              onHoverOut={() => {
                setPrevHovered(false);
                setPrevPressed(false);
              }}
              onPress={handlePrev}
              onPressIn={() => {
                if (canGoPrev) {
                  setPrevPressed(true);
                }
              }}
              onPressOut={() => {
                setPrevPressed(false);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 36,
                height: 36,
                borderRadius: tokens.radii.full,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: prevHovered ? schemeTokens.borderStrong : schemeTokens.borderSubtle,
                outlineStyle: "none",
                backgroundColor: prevHovered ? controlHoverBg : controlRestBg,
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                boxShadow: prevFocused ? focusRingShadow : controlShadow,
                color: schemeTokens.foreground,
                opacity: canGoPrev ? 0.94 : 0.35,
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={testId !== undefined ? `${testId}-prev` : undefined}
              type="button"
            >
              <Icon name={isRtl ? "chevron-right" : "chevron-left"} size={18} />
            </PressablePrimitive>
          </MotionView>
        ) : null}

        {slides.length > 0 ? (
          <Box
            onLostPointerCapture={handleTrackPointerCancel}
            onPointerCancel={handleTrackPointerCancel}
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={handleTrackPointerUp}
            onWheel={handleTrackWheel}
            style={{ width: "100%", overflow: "hidden", touchAction: "pan-y", userSelect: "none" }}
          >
            <Box
              ref={(el) => {
                trackRef.current = el;
              }}
              style={{
                display: "flex",
                flexDirection: "row",
                width: "100%",
                transform: `translate3d(${String(baseTranslatePct)}%, 0, 0)`,
                transition: reducedMotion ? "none" : CAROUSEL_SNAP_TRANSITION,
              }}
              testId={testId !== undefined ? `${testId}-track` : undefined}
            >
              {slides.map((slide, idx) => {
                const isActiveSlide = idx === activeIndex;
                let slideTestId: string | undefined;
                if (testId !== undefined) {
                  slideTestId = isActiveSlide ? `${testId}-slide` : `${testId}-slide-${slide.id}`;
                }
                return (
                  <Box
                    ariaHidden={!isActiveSlide}
                    ariaLabel={
                      slide.label ?? `Slide ${String(idx + 1)} of ${String(slides.length)}`
                    }
                    key={slide.id}
                    role="group"
                    style={{
                      flexGrow: 0,
                      flexShrink: 0,
                      flexBasis: "100%",
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    testId={slideTestId}
                  >
                    {slide.content}
                  </Box>
                );
              })}
            </Box>
          </Box>
        ) : null}

        {showControls && slides.length > 1 ? (
          <MotionView
            opacity={nextMotion.opacity}
            scale={nextMotion.scale}
            style={{
              position: "absolute",
              insetInlineEnd: tokens.spacing["3"] ?? 12,
              zIndex: 2,
              display: "inline-flex",
            }}
            tier="micro"
            translateY={nextMotion.translateY}
          >
            <PressablePrimitive
              ariaLabel="Next slide"
              disabled={!canGoNext}
              onBlur={() => {
                setNextFocused(false);
              }}
              onFocus={() => {
                if (canGoNext && focusModality.shouldShowFocusRing()) {
                  setNextFocused(true);
                }
              }}
              onHoverIn={() => {
                if (canGoNext) {
                  setNextHovered(true);
                }
              }}
              onHoverOut={() => {
                setNextHovered(false);
                setNextPressed(false);
              }}
              onPress={handleNext}
              onPressIn={() => {
                if (canGoNext) {
                  setNextPressed(true);
                }
              }}
              onPressOut={() => {
                setNextPressed(false);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 36,
                height: 36,
                borderRadius: tokens.radii.full,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: nextHovered ? schemeTokens.borderStrong : schemeTokens.borderSubtle,
                outlineStyle: "none",
                backgroundColor: nextHovered ? controlHoverBg : controlRestBg,
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                boxShadow: nextFocused ? focusRingShadow : controlShadow,
                color: schemeTokens.foreground,
                opacity: canGoNext ? 0.94 : 0.35,
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={testId !== undefined ? `${testId}-next` : undefined}
              type="button"
            >
              <Icon name={isRtl ? "chevron-left" : "chevron-right"} size={18} />
            </PressablePrimitive>
          </MotionView>
        ) : null}
      </SurfaceFrame>

      {showIndicators && slides.length > 1 ? (
        <Box
          ariaLabel="Slide indicators"
          role="tablist"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: tokens.spacing["2"] ?? 8,
          }}
          testId={testId !== undefined ? `${testId}-indicators` : undefined}
        >
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <PressablePrimitive
                ariaLabel={slide.label ?? `Go to slide ${String(idx + 1)}`}
                ariaSelected={isActive}
                key={slide.id}
                onPress={() => {
                  goToIndex(idx, false);
                }}
                role="tab"
                style={{
                  padding: 0,
                  margin: 0,
                  width: isActive ? 20 : 8,
                  height: 8,
                  borderRadius: tokens.radii.full,
                  borderWidth: 0,
                  backgroundColor: isActive
                    ? schemeTokens.ramps.brand.step9
                    : schemeTokens.borderStrong,
                  transition: reducedMotion
                    ? "none"
                    : "width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={testId !== undefined ? `${testId}-dot-${String(idx)}` : undefined}
                type="button"
              />
            );
          })}
        </Box>
      ) : null}

      <Box
        // Auto-rotation must not narrate every slide; announce only user-driven changes.
        ariaLive={isAutoRotating ? "off" : "polite"}
        role="status"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          opacity: 0,
          pointerEvents: "none",
        }}
        testId={testId !== undefined ? `${testId}-live` : undefined}
      >
        <TextPrimitive as="span">{liveMessage}</TextPrimitive>
      </Box>
    </Box>
  );
}
