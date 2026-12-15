import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { projectSnapVelocity } from "@voloux/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveCarouselIndex } from "../utils/resolve-carousel-index.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { CarouselProps } from "../types/carousel-props.js";

interface CarouselKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface CarouselPointerEvent {
  readonly clientX: number;
  readonly button: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

interface CarouselDragState {
  readonly x: number;
  readonly pointerId: number | undefined;
  lastX: number;
  lastTime: number;
  velocityPxPerSec: number;
}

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
  const haptics = useHaptics(config.interaction.haptics);

  const clampedInitial = resolveCarouselIndex(initialIndex, slides.length, false);
  const [uncontrolledIndex, setUncontrolledIndex] = useState<number>(clampedInitial);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [prevHovered, setPrevHovered] = useState(false);
  const [prevPressed, setPrevPressed] = useState(false);
  const [nextHovered, setNextHovered] = useState(false);
  const [nextPressed, setNextPressed] = useState(false);
  const trackRef = useRef<unknown>(null);
  const dragStartRef = useRef<CarouselDragState | null>(null);

  const isControlled = controlledIndex !== undefined;
  const rawIndex = isControlled ? controlledIndex : uncontrolledIndex;
  const activeIndex = resolveCarouselIndex(rawIndex, slides.length, false);
  const isPaused = hovered || focused;

  const goToIndex = useCallback(
    (targetIndex: number, useLoop: boolean): void => {
      if (slides.length === 0) {
        return;
      }
      const nextIndex = resolveCarouselIndex(targetIndex, slides.length, useLoop);
      if (nextIndex === activeIndex) {
        return;
      }
      if (!isControlled) {
        setUncontrolledIndex(nextIndex);
      }
      haptics.trigger("selection");
      if (onIndexChange !== undefined) {
        onIndexChange(nextIndex);
      }
    },
    [slides.length, activeIndex, isControlled, haptics, onIndexChange],
  );

  const handleNext = useCallback((): void => {
    goToIndex(activeIndex + 1, loop);
  }, [activeIndex, loop, goToIndex]);

  const handlePrev = useCallback((): void => {
    goToIndex(activeIndex - 1, loop);
  }, [activeIndex, loop, goToIndex]);

  useEffect(() => {
    if (
      reducedMotion ||
      autoPlayMs === undefined ||
      autoPlayMs <= 0 ||
      slides.length <= 1 ||
      isPaused
    ) {
      return undefined;
    }
    const timer = setInterval(() => {
      goToIndex(activeIndex + 1, true);
    }, autoPlayMs);
    return () => {
      clearInterval(timer);
    };
  }, [reducedMotion, autoPlayMs, slides.length, isPaused, activeIndex, goToIndex]);

  const handleTrackPointerDown = useCallback(
    (event: CarouselPointerEvent): void => {
      if (slides.length <= 1 || event.button !== 0) {
        return;
      }
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      const now = Date.now();
      dragStartRef.current = {
        x: event.clientX,
        pointerId: event.pointerId,
        lastX: event.clientX,
        lastTime: now,
        velocityPxPerSec: 0,
      };
      applyTrackStyle(
        trackRef.current,
        `translate3d(-${String(activeIndex * 100)}%, 0, 0)`,
        "none",
      );
    },
    [activeIndex, slides.length],
  );

  const handleTrackPointerMove = useCallback(
    (event: CarouselPointerEvent): void => {
      const start = dragStartRef.current;
      if (start === null) {
        return;
      }
      const now = Date.now();
      const dtSec = Math.max(0.008, (now - start.lastTime) / 1000);
      start.velocityPxPerSec = (event.clientX - start.lastX) / dtSec;
      start.lastX = event.clientX;
      start.lastTime = now;

      const rawDelta = event.clientX - start.x;
      const isOverDraggingStart = !loop && activeIndex === 0 && rawDelta > 0;
      const isOverDraggingEnd = !loop && activeIndex === slides.length - 1 && rawDelta < 0;
      const effectiveOffset =
        isOverDraggingStart || isOverDraggingEnd
          ? Math.sign(rawDelta) * Math.log1p(Math.abs(rawDelta) / 28) * 32
          : rawDelta;

      applyTrackStyle(
        trackRef.current,
        `translate3d(calc(-${String(activeIndex * 100)}% + ${String(effectiveOffset)}px), 0, 0)`,
        "none",
      );
    },
    [loop, activeIndex, slides.length],
  );

  const handleTrackPointerCancel = useCallback(
    (event: CarouselPointerEvent): void => {
      const start = dragStartRef.current;
      if (start?.pointerId !== undefined) {
        event.currentTarget?.releasePointerCapture?.(start.pointerId);
      }
      dragStartRef.current = null;
      applyTrackStyle(
        trackRef.current,
        `translate3d(-${String(activeIndex * 100)}%, 0, 0)`,
        reducedMotion ? "none" : CAROUSEL_SNAP_TRANSITION,
      );
    },
    [activeIndex, reducedMotion],
  );

  const handleTrackPointerUp = useCallback(
    (event: CarouselPointerEvent): void => {
      const start = dragStartRef.current;
      if (start === null) {
        return;
      }
      if (start.pointerId !== undefined) {
        event.currentTarget?.releasePointerCapture?.(start.pointerId);
      }
      const delta = event.clientX - start.x;
      const projected = projectSnapVelocity({
        position: delta,
        velocity: start.velocityPxPerSec,
        decelerationRate: 0.992,
      });
      dragStartRef.current = null;
      applyTrackStyle(
        trackRef.current,
        `translate3d(-${String(activeIndex * 100)}%, 0, 0)`,
        reducedMotion ? "none" : CAROUSEL_SNAP_TRANSITION,
      );
      if (projected <= -40) {
        handleNext();
      } else if (projected >= 40) {
        handlePrev();
      }
    },
    [activeIndex, handleNext, handlePrev, reducedMotion],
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
      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        handleNext();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        handlePrev();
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
    [handleNext, handlePrev, goToIndex, slides.length],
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
              left: tokens.spacing["3"] ?? 12,
              zIndex: 2,
              display: "inline-flex",
            }}
            tier="micro"
            translateY={prevMotion.translateY}
          >
            <PressablePrimitive
              ariaLabel="Previous slide"
              disabled={!canGoPrev}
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
                borderColor: schemeTokens.borderSubtle,
                backgroundColor: schemeTokens.canvas,
                color: schemeTokens.foreground,
                opacity: canGoPrev ? 1 : 0.4,
              }}
              testId={testId !== undefined ? `${testId}-prev` : undefined}
              type="button"
            >
              <StructuralIcon name="chevron-left" size={18} />
            </PressablePrimitive>
          </MotionView>
        ) : null}

        {slides.length > 0 ? (
          <Box
            onPointerCancel={handleTrackPointerCancel}
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={handleTrackPointerUp}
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
                transform: `translate3d(-${String(activeIndex * 100)}%, 0, 0)`,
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
              right: tokens.spacing["3"] ?? 12,
              zIndex: 2,
              display: "inline-flex",
            }}
            tier="micro"
            translateY={nextMotion.translateY}
          >
            <PressablePrimitive
              ariaLabel="Next slide"
              disabled={!canGoNext}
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
                borderColor: schemeTokens.borderSubtle,
                backgroundColor: schemeTokens.canvas,
                color: schemeTokens.foreground,
                opacity: canGoNext ? 1 : 0.4,
              }}
              testId={testId !== undefined ? `${testId}-next` : undefined}
              type="button"
            >
              <StructuralIcon name="chevron-right" size={18} />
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
                  marginInline: isActive ? 6 : 0,
                  width: 8,
                  height: 8,
                  borderRadius: tokens.radii.full,
                  borderWidth: 0,
                  backgroundColor: isActive
                    ? schemeTokens.ramps.brand.step9
                    : schemeTokens.borderStrong,
                  transform: isActive ? "scaleX(2.5)" : "scaleX(1)",
                  transition: reducedMotion
                    ? "none"
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={testId !== undefined ? `${testId}-dot-${String(idx)}` : undefined}
                type="button"
              />
            );
          })}
        </Box>
      ) : null}

      <Box
        ariaLive="polite"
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
