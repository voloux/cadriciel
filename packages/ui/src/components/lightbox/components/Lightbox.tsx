import { useCallback, useEffect, useMemo, useRef } from "react";

import { composeRefs, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  Icon,
  MeasuredView,
  MediaPrimitive,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
  ScrollViewPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  InteractiveSurface,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { ColorSpaceController, TextScaleResolver } from "@voloux/ui/tokens";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock/index.js";
import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { usePinchPanZoom } from "../../../hooks/use-pinch-pan-zoom/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { defaultLightboxMaxZoom } from "../constants/default_lightbox_max_zoom.js";
import { defaultLightboxMinZoom } from "../constants/default_lightbox_min_zoom.js";
import { defaultLightboxZoomStep } from "../constants/default_lightbox_zoom_step.js";
import { LightboxController } from "../controllers/lightbox_controller.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { LightboxKeyEvent } from "../types/lightbox_key_event.js";
import type { LightboxPoint } from "../types/lightbox_point.js";
import type { LightboxPointerEvent } from "../types/lightbox_pointer_event.js";
import type { LightboxProps } from "../types/lightbox_props.js";
import type { LightboxState } from "../types/lightbox_state.js";

export function Lightbox(props: LightboxProps): ReactElement | null {
  const {
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
    items,
    initialIndex = 0,
    index: controlledIndex,
    onIndexChange,
    minZoom = defaultLightboxMinZoom,
    maxZoom = defaultLightboxMaxZoom,
    zoomStep = defaultLightboxZoomStep,
    showThumbnails,
    closeOnBackdrop = true,
    initialFocusRef,
    finalFocusRef,
    portalDisabled,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const roundRadius = ButtonRadiusResolver.resolveRound(tokens);
  const scheme = useColorScheme();
  const { direction, reducedTransparency } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const rootRef = useRef<unknown>(null);

  const { open, setOpen } = useControlledOpen({
    componentName: "Lightbox",
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
  });

  const [state, controller] = useMvcController<LightboxState, LightboxController>(
    () => new LightboxController(open, initialIndex),
    (instance) => {
      instance.syncOptions({
        open,
        itemCount: items.length,
        initialIndex,
        controlledIndex,
        minZoom,
        maxZoom,
        zoomStep,
        closeOnBackdrop,
        isRtl,
        doubleTapWindowMs: config.interaction.gestures.doubleTapWindowMs,
        onOpenChange: (nextOpen, details) => {
          const accepted = setOpen(nextOpen, details?.reason ?? "programmatic", details?.event);
          if (!accepted) {
            details?.cancel();
          }
        },
        onIndexChange,
      });
    },
  );

  useBodyScrollLock(open && items.length > 0);
  const presence = usePresence(open, { exitDurationMs: 160, elementRef: rootRef });
  const isExiting = presence.phase === "exiting";

  const { activeIndex, slideDirection, zoom, panX, panY, viewport } = state;

  const filmstripRef = useRef<unknown>(null);
  const activeThumbnailRef = useRef<unknown>(null);
  useEffect(() => {
    if (open) {
      LightboxController.revealActiveThumbnail({
        filmstrip: filmstripRef.current,
        thumbnail: activeThumbnailRef.current,
        reducedMotion: isMotionReduced,
      });
    }
  }, [activeIndex, isMotionReduced, open]);
  const { focusRing } = config.interaction;
  // The strip clips what it scrolls, so it leaves room for the ring and the enlarged thumbnail.
  const thumbnailRingRoom = focusRing.width + focusRing.offset + 2;

  const triggerSelectionTactile = useCallback((): void => {
    tactile.trigger("selection");
  }, [tactile]);

  const triggerImpactLight = useCallback((): void => {
    tactile.trigger("impactLight");
  }, [tactile]);

  const triggerSnapTactile = useCallback((): void => {
    tactile.trigger("snap");
  }, [tactile]);

  const updateIndex = useCallback(
    (nextIndex: number): void => {
      controller.updateIndex(nextIndex, triggerSelectionTactile);
    },
    [controller, triggerSelectionTactile],
  );

  const handleClose = useCallback((): void => {
    controller.requestClose(triggerImpactLight);
  }, [controller, triggerImpactLight]);

  const handleEscape = useCallback((): void => {
    controller.requestClose(triggerImpactLight, "escape-key");
  }, [controller, triggerImpactLight]);

  const handleNext = useCallback((): void => {
    controller.goNext(triggerSelectionTactile);
  }, [controller, triggerSelectionTactile]);

  const handlePrev = useCallback((): void => {
    controller.goPrev(triggerSelectionTactile);
  }, [controller, triggerSelectionTactile]);

  const handleZoomIn = useCallback((): void => {
    controller.zoomIn(triggerSelectionTactile);
  }, [controller, triggerSelectionTactile]);

  const handleZoomOut = useCallback((): void => {
    controller.zoomOut(triggerSelectionTactile);
  }, [controller, triggerSelectionTactile]);

  const handlePinchZoomChange = useCallback(
    (nextZoom: number): void => {
      controller.setZoomLevel(nextZoom);
    },
    [controller],
  );

  const handlePinchPanChange = useCallback(
    (nextX: number, nextY: number): void => {
      controller.setPanOffset(nextX, nextY);
    },
    [controller],
  );

  const handlePinchDoubleTap = useCallback(
    (clientX: number, clientY: number): void => {
      controller.handlePinchDoubleTap(Date.now(), { clientX, clientY });
    },
    [controller],
  );

  const limitPan = useCallback(
    (pan: LightboxPoint, nextZoom: number): LightboxPoint => controller.limitPan(pan, nextZoom),
    [controller],
  );

  const pinchPan = usePinchPanZoom({
    zoom,
    minZoom,
    maxZoom,
    panX,
    panY,
    limitPan,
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
      controller.requestClose(triggerImpactLight, "swipe-dismiss");
    },
  });

  const handleViewportPointerDown = useCallback(
    (event: LightboxPointerEvent): void => {
      controller.handleViewportPointerDown();
      event.stopPropagation();
      pinchPan.handlers.onPointerDown(event);
      if (isUnzoomed) {
        horizontalSwipe.handlers.onPointerDown(event);
        verticalSwipe.handlers.onPointerDown(event);
      }
    },
    [controller, horizontalSwipe.handlers, isUnzoomed, pinchPan.handlers, verticalSwipe.handlers],
  );

  const handleViewportPointerMove = useCallback(
    (event: LightboxPointerEvent): void => {
      pinchPan.handlers.onPointerMove(event);
      if (isUnzoomed) {
        horizontalSwipe.handlers.onPointerMove(event);
        verticalSwipe.handlers.onPointerMove(event);
      }
    },
    [horizontalSwipe.handlers, isUnzoomed, pinchPan.handlers, verticalSwipe.handlers],
  );

  const handleViewportPointerUp = useCallback(
    (event: LightboxPointerEvent): void => {
      pinchPan.handlers.onPointerUp(event);
      horizontalSwipe.handlers.onPointerUp(event);
      verticalSwipe.handlers.onPointerUp(event);
    },
    [horizontalSwipe.handlers, pinchPan.handlers, verticalSwipe.handlers],
  );

  const handleViewportPointerCancel = useCallback(
    (event: LightboxPointerEvent): void => {
      pinchPan.handlers.onPointerCancel(event);
      horizontalSwipe.handlers.onPointerCancel(event);
      verticalSwipe.handlers.onPointerCancel(event);
    },
    [horizontalSwipe.handlers, pinchPan.handlers, verticalSwipe.handlers],
  );

  const handlePicturePointerDown = useCallback((): void => {
    controller.handlePicturePointerDown();
  }, [controller]);

  const handleBackdropPointerDown = useCallback((): void => {
    controller.handleBackdropPointerDown();
  }, [controller]);

  const handleBackdropClick = useCallback((): void => {
    controller.handleBackdropClick(triggerImpactLight);
  }, [controller, triggerImpactLight]);

  const handleContentPointerDown = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      controller.handleContentPointerDown();
      event.stopPropagation();
    },
    [controller],
  );

  const handleContentClick = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      controller.handleContentClick();
      event.stopPropagation();
    },
    [controller],
  );

  const handleStageClick = useCallback(
    (event: LightboxPointerEvent): void => {
      event.stopPropagation();
      controller.handleStageClick(Date.now(), event);
    },
    [controller],
  );

  const handleViewportClick = useCallback(
    (event: LightboxPointerEvent): void => {
      event.stopPropagation();
      controller.handleViewportClick(Date.now(), event, triggerImpactLight);
    },
    [controller, triggerImpactLight],
  );

  const handleViewportMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleViewportMeasure(rect);
    },
    [controller],
  );

  const handlePictureMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handlePictureMeasure(rect);
    },
    [controller],
  );

  const handleKeyDown = useCallback(
    (event: LightboxKeyEvent): void => {
      controller.handleKeyDown(event, {
        onSelection: triggerSelectionTactile,
        onSnap: triggerSnapTactile,
      });
    },
    [controller, triggerSelectionTactile, triggerSnapTactile],
  );

  const overlayFg =
    scheme === "dark" ? schemeTokens.ramps.neutral.step12 : schemeTokens.ramps.neutral.onSolid;

  const backdropBlurStyle = useMemo(
    () =>
      SurfaceEffectsResolver.resolveBackdropBlurStyle({
        scrim: ColorSpaceController.formatWithAlpha(
          ColorSpaceController.parseToOklch(schemeTokens.scrim),
          0.92,
        ),
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [config.defaults.sheet.backdropBlur, reducedTransparency, schemeTokens.scrim],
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
  const zoomPercent = `${String(Math.round(zoom * 100))}%`;

  const panRoom = LightboxController.resolvePanRoom(state);
  const canPan = !isUnzoomed && (panRoom === null || panRoom.x > 0 || panRoom.y > 0);
  let viewportCursor: PrimitiveStyle["cursor"];
  if (canPan) {
    viewportCursor = pinchPan.isPanning ? "grabbing" : "grab";
  }
  // Low windows, such as phones held sideways, leave the picture less room than its usual share.
  const pictureGap = tokens.spacing["2"] ?? 8;
  const pictureMaxHeight =
    viewport !== null && viewport.height > 0
      ? `min(70vh, ${String(Math.max(0, Math.floor(viewport.height) - pictureGap * 2))}px)`
      : "70vh";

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
      onRequestClose={open ? handleClose : undefined}
      visible={presence.isMounted}
    >
      <Box
        dataAttributes={presence.dataAttributes}
        id={id}
        inert={presence.exitingProps.inert}
        onClick={handleBackdropClick}
        onKeyDown={handleKeyDown}
        onPointerDown={handleBackdropPointerDown}
        ref={composeRefs(ref, rootRef)}
        style={{ ...rootStyle, pointerEvents: presence.exitingProps.style?.pointerEvents }}
        testId={testId}
      >
        <FocusScopePrimitive
          autoFocus
          finalFocusRef={finalFocusRef}
          initialFocusRef={initialFocusRef}
          onEscapeKeyDown={open ? handleEscape : undefined}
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
                      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                      fontVariantNumeric: "tabular-nums",
                      color: overlayFg,
                    }}
                    testId={testId !== undefined ? `${testId}-counter` : undefined}
                  >
                    {`${String(activeIndex + 1)} / ${String(items.length)}`}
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
                    radius={roundRadius}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: TextScaleResolver.resolveRoom(tokens, 36),
                      height: TextScaleResolver.resolveRoom(tokens, 36),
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
                      <Icon name="dash-lg" size="md" />
                    </TextPrimitive>
                  </InteractiveSurface>

                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontVariantNumeric: "tabular-nums",
                      color: overlayFg,
                      minWidth: TextScaleResolver.resolveRoom(tokens, 44),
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
                    radius={roundRadius}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: TextScaleResolver.resolveRoom(tokens, 36),
                      height: TextScaleResolver.resolveRoom(tokens, 36),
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
                      <Icon name="plus-lg" size="md" />
                    </TextPrimitive>
                  </InteractiveSurface>

                  <InteractiveSurface
                    accessibilityLabel={messages.close}
                    accessibilityRole="button"
                    emphasis="solid"
                    expandHitTarget
                    onPress={handleClose}
                    radius={roundRadius}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: TextScaleResolver.resolveRoom(tokens, 36),
                      height: TextScaleResolver.resolveRoom(tokens, 36),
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
                      <Icon name="x-lg" size="md" />
                    </TextPrimitive>
                  </InteractiveSurface>
                </Box>
              </Box>

              <MeasuredView
                onMeasure={handleViewportMeasure}
                style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}
              >
                <Box
                  onClick={handleViewportClick}
                  onLostPointerCapture={handleViewportPointerCancel}
                  onPointerCancel={handleViewportPointerCancel}
                  onPointerDown={handleViewportPointerDown}
                  onPointerMove={handleViewportPointerMove}
                  onPointerUp={handleViewportPointerUp}
                  onWheel={pinchPan.handlers.onWheel}
                  style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: 1,
                    minHeight: 0,
                    paddingInline: tokens.spacing["4"] ?? 16,
                    cursor: viewportCursor,
                    touchAction: "none",
                    userSelect: "none",
                  }}
                  testId={testId !== undefined ? `${testId}-viewport` : undefined}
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
                        accessibilityLabel={messages.previous}
                        accessibilityRole="button"
                        emphasis="solid"
                        expandHitTarget
                        onPress={handlePrev}
                        radius={roundRadius}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: TextScaleResolver.resolveRoom(tokens, 40),
                          height: TextScaleResolver.resolveRoom(tokens, 40),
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
                          <Icon mirrorInRtl name="chevron-left" size="lg" />
                        </TextPrimitive>
                      </InteractiveSurface>
                    </Box>
                  ) : null}

                  <Box
                    onClick={handleStageClick}
                    onPointerDown={handlePicturePointerDown}
                    style={{
                      position: "relative",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      maxWidth: "84%",
                    }}
                    testId={testId !== undefined ? `${testId}-stage` : undefined}
                  >
                    <MeasuredView
                      onMeasure={handlePictureMeasure}
                      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
                    />
                    <Box
                      style={{
                        transform: `translate3d(${String(panX + horizontalSwipe.offsetPx)}px, ${String(panY + verticalSwipe.offsetPx)}px, 0) scale(${String(zoom)})`,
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
                            // The stage's width as well, for React Native, which needs a number.
                            maxWidth: `min(100%, calc(84vw - ${String(Math.ceil((tokens.spacing["4"] ?? 16) * 1.68))}px))`,
                            maxHeight: pictureMaxHeight,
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
                        accessibilityLabel={messages.next}
                        accessibilityRole="button"
                        emphasis="solid"
                        expandHitTarget
                        onPress={handleNext}
                        radius={roundRadius}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: TextScaleResolver.resolveRoom(tokens, 40),
                          height: TextScaleResolver.resolveRoom(tokens, 40),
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
                          <Icon mirrorInRtl name="chevron-right" size="lg" />
                        </TextPrimitive>
                      </InteractiveSurface>
                    </Box>
                  ) : null}
                </Box>
              </MeasuredView>

              <Box
                onClick={handleContentClick}
                onPointerDown={handleContentPointerDown}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: tokens.spacing["2.5"] ?? 10,
                  paddingInline: tokens.spacing["4"] ?? 16,
                  paddingTop: pictureGap,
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
                      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                      color: overlayFg,
                      textAlign: "center",
                    }}
                    testId={testId !== undefined ? `${testId}-caption` : undefined}
                  >
                    {currentItem.caption}
                  </TextPrimitive>
                ) : null}

                {shouldShowThumbnails ? (
                  <ScrollViewPrimitive
                    ariaLabel="Thumbnails"
                    contentStyle={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.spacing["2"] ?? 8,
                      width: "max-content",
                      padding: thumbnailRingRoom,
                    }}
                    horizontal
                    ref={filmstripRef}
                    role="tablist"
                    style={{ maxWidth: "100%" }}
                    tabIndex={-1}
                    testId={testId !== undefined ? `${testId}-filmstrip` : undefined}
                  >
                    {items.map((item, idx) => {
                      const isActive = idx === activeIndex;
                      const thumbKey = item.id ?? `${item.src}-${String(idx)}`;
                      return (
                        <PressablePrimitive
                          ariaLabel={item.alt}
                          ariaSelected={isActive}
                          key={thumbKey}
                          onPress={() => {
                            updateIndex(idx);
                          }}
                          ref={isActive ? activeThumbnailRef : undefined}
                          role="tab"
                          style={{
                            padding: 0,
                            margin: 0,
                            width: TextScaleResolver.resolveRoom(tokens, 48),
                            height: TextScaleResolver.resolveRoom(tokens, 48),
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
                          tabIndex={isActive ? 0 : -1}
                          testId={
                            testId !== undefined ? `${testId}-thumbnail-${String(idx)}` : undefined
                          }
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
                  </ScrollViewPrimitive>
                ) : null}
              </Box>
            </Box>
          </SafeAreaPrimitive>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
