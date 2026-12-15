import { useCallback, useMemo, useRef, useState } from "react";

import { useHaptics, usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  FocusScopePrimitive,
  MediaPrimitive,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
  StructuralIcon,
  TextPrimitive,
} from "@voloux/primitives";
import {
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { clampLightboxZoom } from "../utils/clamp-lightbox-zoom.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { LightboxProps } from "../types/lightbox-props.js";

interface LightboxKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

const DEFAULT_MIN_ZOOM = 1;
const DEFAULT_MAX_ZOOM = 3;
const DEFAULT_ZOOM_STEP = 0.5;
const DOUBLE_CLICK_THRESHOLD_MS = 350;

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
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);

  useBodyScrollLock(open);
  const presence = usePresence(open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const clampedInitial = Math.max(0, Math.min(items.length - 1, initialIndex));
  const [uncontrolledIndex, setUncontrolledIndex] = useState<number>(clampedInitial);
  const [zoom, setZoom] = useState<number>(1);
  const lastClickTimeRef = useRef<number>(0);
  const pointerDownInsideContentRef = useRef(false);

  const isControlledIndex = controlledIndex !== undefined;
  const rawIndex = isControlledIndex ? controlledIndex : uncontrolledIndex;
  const activeIndex = items.length > 0 ? Math.max(0, Math.min(items.length - 1, rawIndex)) : 0;

  const [slideState, setSlideState] = useState<{
    readonly prevIndex: number;
    readonly direction: "initial" | "next" | "prev";
  }>(() => ({ prevIndex: activeIndex, direction: "initial" }));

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
      haptics.trigger("selection");
      if (onIndexChange !== undefined) {
        onIndexChange(wrapped);
      }
    },
    [items.length, isControlledIndex, haptics, onIndexChange],
  );

  const handleClose = useCallback((): void => {
    setZoom(1);
    onOpenChange(false);
  }, [onOpenChange]);

  const handleNext = useCallback((): void => {
    updateIndex(activeIndex + 1);
  }, [activeIndex, updateIndex]);

  const handlePrev = useCallback((): void => {
    updateIndex(activeIndex - 1);
  }, [activeIndex, updateIndex]);

  const handleZoomIn = useCallback((): void => {
    setZoom((current) => clampLightboxZoom(current + zoomStep, minZoom, maxZoom));
  }, [zoomStep, minZoom, maxZoom]);

  const handleZoomOut = useCallback((): void => {
    setZoom((current) => clampLightboxZoom(current - zoomStep, minZoom, maxZoom));
  }, [zoomStep, minZoom, maxZoom]);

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
      if (now - lastClickTimeRef.current <= DOUBLE_CLICK_THRESHOLD_MS) {
        lastClickTimeRef.current = 0;
        setZoom((current) => {
          if (current > minZoom) {
            return minZoom;
          }
          return clampLightboxZoom(2, minZoom, maxZoom);
        });
        return;
      }
      lastClickTimeRef.current = now;
    },
    [minZoom, maxZoom],
  );

  const handleKeyDown = useCallback(
    (event: LightboxKeyEvent): void => {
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
      }
    },
    [handleNext, handlePrev, handleZoomIn, handleZoomOut, minZoom],
  );

  const overlayFg =
    scheme === "dark" ? schemeTokens.ramps.neutral.step12 : schemeTokens.ramps.neutral.onSolid;
  const controlBg = schemeTokens.ramps.neutral.step9;
  const controlFg = schemeTokens.ramps.neutral.onSolid;

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [schemeTokens.scrim, config.defaults.sheet.backdropBlur, reducedTransparency],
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
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: overlayFg,
                  }}
                  testId={testId !== undefined ? `${testId}-counter` : undefined}
                >
                  {`${activeIndex + 1} / ${items.length}`}
                </TextPrimitive>

                <Box
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["2"] ?? 8,
                  }}
                >
                  <PressablePrimitive
                    ariaLabel="Zoom out"
                    disabled={zoom <= minZoom}
                    onPress={handleZoomOut}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 36,
                      height: 36,
                      borderRadius: tokens.radii.full,
                      borderWidth: 0,
                      backgroundColor: controlBg,
                      color: controlFg,
                      opacity: zoom <= minZoom ? 0.45 : 1,
                    }}
                    testId={testId !== undefined ? `${testId}-zoom-out` : undefined}
                    type="button"
                  >
                    <StructuralIcon color={controlFg} name="minus" size={16} />
                  </PressablePrimitive>

                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      color: overlayFg,
                      minWidth: 44,
                      textAlign: "center",
                    }}
                    testId={testId !== undefined ? `${testId}-zoom-level` : undefined}
                  >
                    {zoomPercent}
                  </TextPrimitive>

                  <PressablePrimitive
                    ariaLabel="Zoom in"
                    disabled={zoom >= maxZoom}
                    onPress={handleZoomIn}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 36,
                      height: 36,
                      borderRadius: tokens.radii.full,
                      borderWidth: 0,
                      backgroundColor: controlBg,
                      color: controlFg,
                      opacity: zoom >= maxZoom ? 0.45 : 1,
                    }}
                    testId={testId !== undefined ? `${testId}-zoom-in` : undefined}
                    type="button"
                  >
                    <StructuralIcon color={controlFg} name="plus" size={16} />
                  </PressablePrimitive>

                  <PressablePrimitive
                    ariaLabel="Close media viewer"
                    onPress={handleClose}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 36,
                      height: 36,
                      borderRadius: tokens.radii.full,
                      borderWidth: 0,
                      backgroundColor: controlBg,
                      color: controlFg,
                    }}
                    testId={testId !== undefined ? `${testId}-close` : undefined}
                    type="button"
                  >
                    <StructuralIcon color={controlFg} name="close" size={16} />
                  </PressablePrimitive>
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
                    style={{ position: "absolute", left: tokens.spacing["4"] ?? 16, zIndex: 2 }}
                  >
                    <PressablePrimitive
                      ariaLabel="Previous item"
                      onPress={handlePrev}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 40,
                        height: 40,
                        borderRadius: tokens.radii.full,
                        borderWidth: 0,
                        backgroundColor: controlBg,
                        color: controlFg,
                      }}
                      testId={testId !== undefined ? `${testId}-prev` : undefined}
                      type="button"
                    >
                      <StructuralIcon color={controlFg} name="chevron-left" size={20} />
                    </PressablePrimitive>
                  </Box>
                ) : null}

                <Box
                  onClick={handleStageClick}
                  onPointerDown={handleContentPointerDown}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    maxWidth: "84%",
                    maxHeight: "74vh",
                    overflow: "hidden",
                  }}
                  testId={testId !== undefined ? `${testId}-stage` : undefined}
                >
                  <Box
                    style={{
                      transform: `scale(${String(zoom)})`,
                      transition: !isMotionReduced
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
                    style={{ position: "absolute", right: tokens.spacing["4"] ?? 16, zIndex: 2 }}
                  >
                    <PressablePrimitive
                      ariaLabel="Next item"
                      onPress={handleNext}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 40,
                        height: 40,
                        borderRadius: tokens.radii.full,
                        borderWidth: 0,
                        backgroundColor: controlBg,
                        color: controlFg,
                      }}
                      testId={testId !== undefined ? `${testId}-next` : undefined}
                      type="button"
                    >
                      <StructuralIcon color={controlFg} name="chevron-right" size={20} />
                    </PressablePrimitive>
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
                      fontFamily: config.typography.fontFamily.sans.join(", "),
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
                    role="tablist"
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: tokens.spacing["2"] ?? 8,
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
