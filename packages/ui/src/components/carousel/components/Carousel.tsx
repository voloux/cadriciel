import { useCallback, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  SurfaceEffectsResolver,
  SwipeGestureController,
} from "../../../shared/index.js";
import { CAROUSEL_SNAP_TRANSITION } from "../constants/carousel_snap_transition.js";
import { CAROUSEL_SWIPE_DIRECTIONS } from "../constants/carousel_swipe_directions.js";
import { CarouselController } from "../controllers/carousel_controller.js";
import { CarouselStyleResolver } from "../styles/carousel_style_resolver.js";

import type { ReactElement } from "react";

import type { CarouselKeyEvent } from "../types/carousel_key_event.js";
import type { CarouselProps } from "../types/carousel_props.js";
import type { CarouselState } from "../types/carousel_state.js";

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
  const isRtl = useVolouxContext().direction === "rtl";
  const dirSign: -1 | 1 = isRtl ? -1 : 1;
  const gesturesConfig = config.interaction.gestures;
  const gesturesEnabled = gesturesConfig.enabled;
  const tactile = useTactileFeedback();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const controlRestBg = CarouselStyleResolver.resolveControlRestBackground(schemeTokens);
  const controlHoverBg = schemeTokens.canvas;
  const controlShadow = CarouselStyleResolver.resolveControlShadow(scheme);

  const trackRef = useRef<unknown>(null);
  const frameRef = useRef<unknown>(null);
  useFocusRecovery(frameRef);
  const viewportRef = useRef<unknown>(null);
  const hasSlides = slides.length > 0;
  useEffect(
    () => (hasSlides ? CarouselController.keepUnscrolled(viewportRef.current) : undefined),
    [hasSlides],
  );
  const slideIds = useMemo(() => slides.map((slide) => slide.id), [slides]);

  const [state, controller] = useMvcController<CarouselState, CarouselController>(
    () => new CarouselController({ slideIds, initialIndex, index: controlledIndex, loop }),
    (ctrl) => {
      ctrl.syncOptions({ slideIds, initialIndex, index: controlledIndex, loop });
    },
  );

  const isPaused = state.hovered || state.focused;
  const isAutoRotating =
    !reducedMotion && autoPlayMs !== undefined && autoPlayMs > 0 && slides.length > 1 && !isPaused;
  const baseTranslatePct = (isRtl ? 1 : -1) * state.activeIndex * 100;

  const handleNext = useCallback((): void => {
    controller.goNext(onIndexChange, tactile.trigger);
  }, [controller, onIndexChange, tactile.trigger]);

  const handlePrev = useCallback((): void => {
    controller.goPrev(onIndexChange, tactile.trigger);
  }, [controller, onIndexChange, tactile.trigger]);

  const onIndexChangeRef = useRef(onIndexChange);
  useEffect(() => {
    onIndexChangeRef.current = onIndexChange;
  }, [onIndexChange]);

  useEffect(() => {
    if (!isAutoRotating) {
      return undefined;
    }
    const timer = setInterval(() => {
      controller.goToIndex(state.activeIndex + 1, true, onIndexChangeRef.current, tactile.trigger);
    }, autoPlayMs);
    return () => {
      clearInterval(timer);
    };
  }, [isAutoRotating, autoPlayMs, controller, state.activeIndex, tactile.trigger]);

  const handleKeyDown = useCallback(
    (event: CarouselKeyEvent): void => {
      controller.handleKeyDown(event, { isRtl, onIndexChange, onTactile: tactile.trigger });
    },
    [controller, isRtl, onIndexChange, tactile.trigger],
  );

  const rootStyle = useMemo(
    () => CarouselStyleResolver.resolveRootStyle({ tokens, style }),
    [tokens, style],
  );

  const canSwipe = gesturesEnabled && slides.length > 1;
  const canGoPrev = slides.length > 1 && (loop || state.activeIndex > 0);
  const canGoNext = slides.length > 1 && (loop || state.activeIndex < slides.length - 1);
  const prevMotion = usePressMotion({
    pressed: state.prevPressed,
    hovered: state.prevHovered,
    disabled: !canGoPrev,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const nextMotion = usePressMotion({
    pressed: state.nextPressed,
    hovered: state.nextHovered,
    disabled: !canGoNext,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const liveMessage =
    slides.length > 0 ? `Slide ${String(state.activeIndex + 1)} of ${String(slides.length)}` : "";

  return (
    <Box
      ariaLabel={ariaLabel ?? "Carousel"}
      as="section"
      id={id}
      onBlur={() => {
        controller.handleFocusedChange(false);
      }}
      onFocus={() => {
        controller.handleFocusedChange(true);
      }}
      onKeyDown={handleKeyDown}
      onPointerEnter={() => {
        controller.handleHoveredChange(true);
      }}
      onPointerLeave={() => {
        controller.handleHoveredChange(false);
      }}
      ref={ref}
      role="region"
      style={rootStyle}
      tabIndex={0}
      testId={testId}
    >
      <SurfaceFrame
        emphasis="outline"
        radius={tokens.radii.lg}
        ref={frameRef}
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
                controller.setPrevState({ focused: false });
              }}
              onFocus={() => {
                if (canGoPrev && focusModality.shouldShowFocusRing()) {
                  controller.setPrevState({ focused: true });
                }
              }}
              onHoverIn={() => {
                if (canGoPrev) {
                  controller.setPrevState({ hovered: true });
                }
              }}
              onHoverOut={() => {
                controller.setPrevState({ hovered: false, pressed: false });
              }}
              onPress={handlePrev}
              onPressIn={() => {
                if (canGoPrev) {
                  controller.setPrevState({ pressed: true });
                }
              }}
              onPressOut={() => {
                controller.setPrevState({ pressed: false });
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: TextScaleResolver.resolveRoom(tokens, 36),
                height: TextScaleResolver.resolveRoom(tokens, 36),
                borderRadius: ButtonRadiusResolver.resolveRound(tokens),
                ...BorderStyleResolver.resolve(
                  tokens,
                  schemeTokens,
                  state.prevHovered ? schemeTokens.borderStrong : schemeTokens.borderSubtle,
                ),
                outlineStyle: "none",
                backgroundColor: state.prevHovered ? controlHoverBg : controlRestBg,
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                boxShadow: state.prevFocused ? focusRingShadow : controlShadow,
                color: schemeTokens.foreground,
                opacity: canGoPrev ? 0.94 : 0.35,
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={testId !== undefined ? `${testId}-prev` : undefined}
              type="button"
            >
              <Icon mirrorInRtl name="chevron-left" size={TextScaleResolver.resolve(tokens, 18)} />
            </PressablePrimitive>
          </MotionView>
        ) : null}

        {hasSlides ? (
          <Box
            onLostPointerCapture={(event) => {
              controller.handleTrackPointerCancel(event, {
                gesturesEnabled,
                rubberBand: gesturesConfig.rubberBand,
                swipeThresholdPx: gesturesConfig.swipeThresholdPx,
                dirSign,
                baseTranslatePct,
                reducedMotion,
                trackNode: trackRef.current,
                onIndexChange,
                onTactile: tactile.trigger,
              });
            }}
            onPointerCancel={(event) => {
              controller.handleTrackPointerCancel(event, {
                gesturesEnabled,
                rubberBand: gesturesConfig.rubberBand,
                swipeThresholdPx: gesturesConfig.swipeThresholdPx,
                dirSign,
                baseTranslatePct,
                reducedMotion,
                trackNode: trackRef.current,
                onIndexChange,
                onTactile: tactile.trigger,
              });
            }}
            onPointerDown={(event) => {
              controller.handleTrackPointerDown(event, gesturesEnabled);
            }}
            onPointerMove={(event) => {
              controller.handleTrackPointerMove(event, {
                gesturesEnabled,
                rubberBand: gesturesConfig.rubberBand,
                swipeThresholdPx: gesturesConfig.swipeThresholdPx,
                dirSign,
                baseTranslatePct,
                reducedMotion,
                trackNode: trackRef.current,
                onIndexChange,
                onTactile: tactile.trigger,
              });
            }}
            onPointerUp={(event) => {
              controller.handleTrackPointerUp(event, {
                gesturesEnabled,
                rubberBand: gesturesConfig.rubberBand,
                swipeThresholdPx: gesturesConfig.swipeThresholdPx,
                dirSign,
                baseTranslatePct,
                reducedMotion,
                trackNode: trackRef.current,
                onIndexChange,
                onTactile: tactile.trigger,
              });
            }}
            onWheel={(event) => {
              controller.handleTrackWheel(event, {
                gesturesEnabled,
                dirSign,
                onIndexChange,
                onTactile: tactile.trigger,
              });
            }}
            ref={viewportRef}
            style={{
              width: "100%",
              overflow: "hidden",
              touchAction: canSwipe
                ? SwipeGestureController.resolveTouchAction("horizontal")
                : undefined,
              userSelect: canSwipe ? "none" : undefined,
            }}
            swipeDirections={canSwipe ? CAROUSEL_SWIPE_DIRECTIONS : undefined}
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
                const isActiveSlide = idx === state.activeIndex;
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
                    inert={!isActiveSlide}
                    key={slide.id}
                    role="group"
                    style={{
                      flexGrow: 0,
                      flexShrink: 0,
                      flexBasis: "100%",
                      width: "100%",
                      // Content spans the slide and stays centered top to bottom.
                      display: "flex",
                      flexDirection: "column",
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
                controller.setNextState({ focused: false });
              }}
              onFocus={() => {
                if (canGoNext && focusModality.shouldShowFocusRing()) {
                  controller.setNextState({ focused: true });
                }
              }}
              onHoverIn={() => {
                if (canGoNext) {
                  controller.setNextState({ hovered: true });
                }
              }}
              onHoverOut={() => {
                controller.setNextState({ hovered: false, pressed: false });
              }}
              onPress={handleNext}
              onPressIn={() => {
                if (canGoNext) {
                  controller.setNextState({ pressed: true });
                }
              }}
              onPressOut={() => {
                controller.setNextState({ pressed: false });
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: TextScaleResolver.resolveRoom(tokens, 36),
                height: TextScaleResolver.resolveRoom(tokens, 36),
                borderRadius: ButtonRadiusResolver.resolveRound(tokens),
                ...BorderStyleResolver.resolve(
                  tokens,
                  schemeTokens,
                  state.nextHovered ? schemeTokens.borderStrong : schemeTokens.borderSubtle,
                ),
                outlineStyle: "none",
                backgroundColor: state.nextHovered ? controlHoverBg : controlRestBg,
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                boxShadow: state.nextFocused ? focusRingShadow : controlShadow,
                color: schemeTokens.foreground,
                opacity: canGoNext ? 0.94 : 0.35,
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={testId !== undefined ? `${testId}-next` : undefined}
              type="button"
            >
              <Icon mirrorInRtl name="chevron-right" size={TextScaleResolver.resolve(tokens, 18)} />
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
            // The dots' press areas reach past what is drawn, without moving the layout.
            marginBlock: -8,
          }}
          testId={testId !== undefined ? `${testId}-indicators` : undefined}
        >
          {slides.map((slide, idx) => {
            const isActive = idx === state.activeIndex;
            return (
              <PressablePrimitive
                ariaLabel={slide.label ?? `Go to slide ${String(idx + 1)}`}
                ariaSelected={isActive}
                key={slide.id}
                onPress={() => {
                  controller.goToIndex(idx, false, onIndexChange, tactile.trigger);
                }}
                role="tab"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  height: 24,
                  paddingBlock: 0,
                  paddingInline: 6,
                  margin: 0,
                  borderRadius: tokens.radii.full,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                }}
                testId={testId !== undefined ? `${testId}-dot-${String(idx)}` : undefined}
                type="button"
              >
                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "block",
                    width: isActive ? 20 : 8,
                    height: 8,
                    borderRadius: tokens.radii.full,
                    backgroundColor: isActive
                      ? schemeTokens.ramps.brand.step9
                      : schemeTokens.borderStrong,
                    transition: reducedMotion
                      ? "none"
                      : "width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                />
              </PressablePrimitive>
            );
          })}
        </Box>
      ) : null}

      <Box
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
