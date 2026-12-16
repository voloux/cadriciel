import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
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
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveDrawerLayout } from "../styles/resolve-drawer-layout.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DrawerProps } from "../types/drawer-props.js";

interface DrawerPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
  readonly stopPropagation: () => void;
}

function resolveDrawerSlideAnimation(
  physicalSide: "left" | "right" | "top" | "bottom",
  exiting: boolean,
): string {
  if (exiting) {
    return `vx-drawer-out-${physicalSide} var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards`;
  }
  return `vx-drawer-in-${physicalSide} var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)`;
}

export function Drawer(props: DrawerProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];

  useBodyScrollLock(props.open);
  const presence = usePresence(props.open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();
  const pointerDownInsidePanelRef = useRef(false);

  const { onOpenChange, onSizeChange } = props;
  const side = props.side ?? "end";
  const size = props.size ?? "md";
  const writingDirection = props.dir ?? (config.layout.direction === "rtl" ? "rtl" : "ltr");
  const closeOnBackdrop = props.closeOnBackdrop !== false;
  const closeOnEscape = props.closeOnEscape !== false;
  const showCloseButton = props.showCloseButton !== false;
  const swipeToDismiss = props.swipeToDismiss !== false;
  const resizable =
    props.resizable === true && size !== "full" && config.interaction.resizing.enabled;

  const tactile = useTactileFeedback();
  const prevOpenRef = useRef(props.open);
  useEffect(() => {
    if (!prevOpenRef.current && props.open) {
      tactile.trigger("impactLight");
    }
    prevOpenRef.current = props.open;
  }, [props.open, tactile]);

  const layout = useMemo(
    () => resolveDrawerLayout(side, size, writingDirection),
    [side, size, writingDirection],
  );

  const isHorizontalDrawer = layout.physicalSide === "left" || layout.physicalSide === "right";
  const defaultDimension = useMemo((): number => {
    if (isHorizontalDrawer && typeof layout.width === "number") {
      return layout.width;
    }
    if (!isHorizontalDrawer && typeof layout.height === "number") {
      return layout.height;
    }
    return 380;
  }, [isHorizontalDrawer, layout.height, layout.width]);

  const minSize = props.minSize ?? 220;
  const maxSize = props.maxSize ?? 720;
  const [customSize, setCustomSize] = useState<number | null>(null);
  const currentDimension = customSize ?? defaultDimension;

  const handleClose = useCallback((): void => {
    tactile.trigger("impactLight");
    if (onOpenChange !== undefined) {
      onOpenChange(false);
    }
  }, [onOpenChange, tactile]);

  const handleDimensionChange = useCallback(
    (nextSize: number): void => {
      setCustomSize(nextSize);
      onSizeChange?.(nextSize);
    },
    [onSizeChange],
  );

  const isRtlConfig = config.layout.direction === "rtl";
  const resizeInvertDelta = useMemo((): boolean => {
    if (layout.physicalSide === "left") {
      return isRtlConfig;
    }
    if (layout.physicalSide === "right") {
      return !isRtlConfig;
    }
    return layout.physicalSide === "bottom";
  }, [isRtlConfig, layout.physicalSide]);

  const resize = useResizeHandle({
    orientation: isHorizontalDrawer ? "horizontal" : "vertical",
    size: currentDimension,
    defaultSize: defaultDimension,
    minSize,
    maxSize,
    invertDelta: resizeInvertDelta,
    enabled: resizable,
    onSizeChange: handleDimensionChange,
  });

  const lastResizeClickMsRef = useRef<number>(0);
  const handleResizeClick = useCallback(
    (event: DrawerPointerEvent): void => {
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

  const swipeDirSign = isHorizontalDrawer && isRtlConfig ? -1 : 1;
  const dismissPhysicalSign =
    layout.physicalSide === "left" || layout.physicalSide === "top" ? -1 : 1;
  const dismissSignedDir = dismissPhysicalSign * swipeDirSign;

  const swipe = useSwipeGesture({
    axis: isHorizontalDrawer ? "horizontal" : "vertical",
    enabled: swipeToDismiss && !resize.isResizing,
    allowPositive: dismissSignedDir === 1,
    allowNegative: dismissSignedDir === -1,
    onSwipeCommit: () => {
      handleClose();
    },
  });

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
    (event: DrawerPointerEvent): void => {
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
    (event: DrawerPointerEvent): void => {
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
    (event: DrawerPointerEvent): void => {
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
    (event: DrawerPointerEvent): void => {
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

  const handlePanelClick = useCallback((event: DrawerPointerEvent): void => {
    pointerDownInsidePanelRef.current = false;
    event.stopPropagation();
  }, []);

  const panelStyle: PrimitiveStyle = useMemo(() => {
    let edgeBorder: PrimitiveStyle;
    if (layout.physicalSide === "left") {
      edgeBorder = {
        borderRightWidth: 1,
        borderRightStyle: "solid",
        borderRightColor: schemeTokens.borderSubtle,
      };
    } else if (layout.physicalSide === "right") {
      edgeBorder = {
        borderLeftWidth: 1,
        borderLeftStyle: "solid",
        borderLeftColor: schemeTokens.borderSubtle,
      };
    } else if (layout.physicalSide === "top") {
      edgeBorder = {
        borderBottomWidth: 1,
        borderBottomStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
      };
    } else {
      edgeBorder = {
        borderTopWidth: 1,
        borderTopStyle: "solid",
        borderTopColor: schemeTokens.borderSubtle,
      };
    }

    const base: PrimitiveStyle = {
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["4"] ?? 16,
      overflow: "hidden",
      borderWidth: 0,
      ...edgeBorder,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [layout.physicalSide, schemeTokens.borderSubtle, tokens.spacing, props.style]);

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [schemeTokens.scrim, config.defaults.sheet.backdropBlur, reducedTransparency],
  );

  const resolvedWidth = isHorizontalDrawer && resizable ? currentDimension : layout.width;
  const resolvedHeight = !isHorizontalDrawer && resizable ? currentDimension : layout.height;

  const swipeTransform = useMemo((): string | undefined => {
    if (!swipe.isSwiping && swipe.offsetPx === 0) {
      return undefined;
    }
    return isHorizontalDrawer
      ? `translate3d(${String(swipe.offsetPx)}px, 0, 0)`
      : `translate3d(0, ${String(swipe.offsetPx)}px, 0)`;
  }, [isHorizontalDrawer, swipe.isSwiping, swipe.offsetPx]);

  const resizeHandleStyle = useMemo((): PrimitiveStyle => {
    const hit = resize.hitWidthPx;
    const base: PrimitiveStyle = {
      position: "absolute",
      zIndex: 2,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      touchAction: "none",
      outline: "none",
    };
    if (layout.physicalSide === "left") {
      return {
        ...base,
        top: 0,
        bottom: 0,
        right: -Math.floor(hit / 2),
        width: hit,
        cursor: "col-resize",
      };
    }
    if (layout.physicalSide === "right") {
      return {
        ...base,
        top: 0,
        bottom: 0,
        left: -Math.floor(hit / 2),
        width: hit,
        cursor: "col-resize",
      };
    }
    if (layout.physicalSide === "top") {
      return {
        ...base,
        left: 0,
        right: 0,
        bottom: -Math.floor(hit / 2),
        height: hit,
        cursor: "row-resize",
      };
    }
    return {
      ...base,
      left: 0,
      right: 0,
      top: -Math.floor(hit / 2),
      height: hit,
      cursor: "row-resize",
    };
  }, [layout.physicalSide, resize.hitWidthPx]);

  if (!presence.isMounted) {
    return null;
  }

  let backdropAnimation: string | undefined;
  if (!isMotionReduced) {
    backdropAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
  }

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal}
      onRequestClose={handleEscape}
      visible={presence.isMounted}
    >
      <Box
        dir={writingDirection}
        onClick={handleBackdropClick}
        onPointerDown={handleBackdropPointerDown}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: config.layout.zIndex.modal,
          display: "flex",
          flexDirection: "row",
          justifyContent: layout.justifyContent,
          alignItems: layout.alignItems,
          ...backdropBlurStyle,
          animation: backdropAnimation,
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={handleEscape}
          restoreFocus
          style={{
            position: "relative",
            width: resolvedWidth,
            maxWidth: "100vw",
            height: resolvedHeight,
            maxHeight: "100vh",
            display: "flex",
            outline: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-focus-scope` : undefined}
          trapped
        >
          <Box
            ariaDescribedBy={props.description !== undefined ? descriptionId : undefined}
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
              height: "100%",
              transform: swipeTransform,
              transition:
                swipe.isSwiping || isMotionReduced
                  ? "none"
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              animation: isMotionReduced
                ? undefined
                : resolveDrawerSlideAnimation(layout.physicalSide, isExiting),
            }}
            testId={props.testId}
          >
            {resizable ? (
              <Box
                ariaLabel="Resize drawer"
                ariaOrientation={isHorizontalDrawer ? "vertical" : "horizontal"}
                ariaValueMax={maxSize}
                ariaValueMin={minSize}
                ariaValueNow={Math.round(currentDimension)}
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
                style={resizeHandleStyle}
                tabIndex={0}
                testId={props.testId !== undefined ? `${props.testId}-resize-handle` : undefined}
              >
                <Box
                  style={{
                    width: isHorizontalDrawer ? 2 : 32,
                    height: isHorizontalDrawer ? 32 : 2,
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
                      top: isHorizontalDrawer ? "50%" : undefined,
                      left: isHorizontalDrawer ? undefined : "50%",
                      transform: isHorizontalDrawer ? "translateY(-50%)" : "translateX(-50%)",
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
            <SurfaceFrame
              emphasis="soft"
              padding={tokens.spacing["5"] ?? 20}
              radius={0}
              style={panelStyle}
              tier="overlay"
              tone="neutral"
            >
              {props.title !== undefined || showCloseButton ? (
                <Box
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: tokens.spacing["3"] ?? 12,
                    flexShrink: 0,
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
                      accessibilityLabel="Close drawer"
                      accessibilityRole="button"
                      emphasis="ghost"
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
                        style={{ display: "inline-flex", alignItems: "center" }}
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
          </Box>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
