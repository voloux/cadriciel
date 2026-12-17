import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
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
import { FontWeightStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";
import { DrawerController } from "../controllers/drawer_controller.js";
import { DrawerLayoutStyleResolver } from "../styles/drawer_layout_style_resolver.js";

import type { ReactElement } from "react";

import type { DisclosureState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DrawerPointerEvent } from "../types/drawer_pointer_event.js";
import type { DrawerProps } from "../types/drawer_props.js";

export function Drawer(props: DrawerProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction, reducedTransparency } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const keyboardHeight = useKeyboardHeight();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];

  const { onOpenChange, onSizeChange } = props;
  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "Drawer",
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange,
  });
  const side = props.side ?? "end";
  const size = props.size ?? "md";
  const writingDirection = props.dir ?? direction;
  const closeOnBackdrop = props.closeOnBackdrop !== false;
  const closeOnEscape = props.closeOnEscape !== false;
  const showCloseButton = props.showCloseButton !== false;
  const swipeToDismiss = props.swipeToDismiss !== false;
  const resizable =
    props.resizable === true && size !== "full" && config.interaction.resizing.enabled;

  const panelRef = useRef<unknown>(null);
  const [, controller] = useMvcController<DisclosureState, DrawerController>(
    () => new DrawerController(isOpen),
    (instance) => {
      instance.syncOptions({
        open: isOpen,
        closeOnBackdrop,
        closeOnEscape,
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

  const layout = useMemo(
    () => DrawerLayoutStyleResolver.resolve({ side, size, writingDirection }),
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

  const triggerCloseTactile = useCallback((): void => {
    tactile.trigger("impactLight");
  }, [tactile]);

  const handleClose = useCallback((): void => {
    controller.requestClose(triggerCloseTactile);
  }, [controller, triggerCloseTactile]);

  const handleDimensionChange = useCallback(
    (nextSize: number): void => {
      setCustomSize(nextSize);
      onSizeChange?.(nextSize);
    },
    [onSizeChange],
  );

  const isRtlConfig = writingDirection === "rtl";
  const resizeInvertDelta = useMemo(
    (): boolean => DrawerController.shouldInvertResizeDelta(layout.physicalSide, isRtlConfig),
    [isRtlConfig, layout.physicalSide],
  );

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

  const handleResizeClick = useCallback(
    (event: DrawerPointerEvent): void => {
      event.stopPropagation();
      controller.handleResizeClick(Date.now(), resize.handlers.onDoubleClick);
    },
    [controller, resize.handlers],
  );

  const dismissSignedDir = DrawerController.resolveDismissSignedDirection(
    layout.physicalSide,
    isRtlConfig,
  );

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
    controller.handleBackdropPointerDown();
  }, [controller]);

  const handleBackdropClick = useCallback((): void => {
    controller.handleBackdropClick(triggerCloseTactile);
  }, [controller, triggerCloseTactile]);

  const handleEscape = useCallback((): void => {
    controller.handleEscape(triggerCloseTactile);
  }, [controller, triggerCloseTactile]);

  const handlePanelPointerDown = useCallback(
    (event: DrawerPointerEvent): void => {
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

  const handlePanelClick = useCallback(
    (event: DrawerPointerEvent): void => {
      controller.handlePanelClick();
      event.stopPropagation();
    },
    [controller],
  );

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

  let panelTouchAction: "pan-y" | "pan-x" | undefined;
  if (swipeToDismiss) {
    panelTouchAction = isHorizontalDrawer ? "pan-y" : "pan-x";
  }

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal}
      onRequestClose={handleEscape}
      visible={presence.isMounted}
    >
      <Box
        dataAttributes={presence.dataAttributes}
        dir={writingDirection}
        inert={presence.exitingProps.inert}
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
          paddingBottom:
            layout.physicalSide === "bottom" && keyboardHeight > 0 ? keyboardHeight : 0,
          pointerEvents: presence.exitingProps.style?.pointerEvents,
          ...backdropBlurStyle,
          animation: backdropAnimation,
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
            position: "relative",
            width: resolvedWidth,
            maxWidth: "100vw",
            height: resolvedHeight,
            maxHeight: keyboardHeight > 0 ? `calc(100dvh - ${String(keyboardHeight)}px)` : "100dvh",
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
              height: "100%",
              touchAction: panelTouchAction,
              transform: swipeTransform,
              transition:
                swipe.isSwiping || isMotionReduced
                  ? "none"
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              animation: isMotionReduced
                ? undefined
                : DrawerController.resolveSlideAnimation(layout.physicalSide, isExiting),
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
