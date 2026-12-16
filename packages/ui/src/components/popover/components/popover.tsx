import { isValidElement, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  resolveSurfaceRecipe,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PopoverProps } from "../types/popover-props.js";

interface PopoverKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 100, height: 36 };
const DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 220, height: 120 };

function isInteractiveTrigger(node: unknown): boolean {
  if (!isValidElement(node)) {
    return false;
  }
  return typeof node.type !== "string" || node.type === "button" || node.type === "a";
}

function resolvePopoverOrigin(placement: string, isRtl: boolean): string {
  const startEdge = isRtl ? "right" : "left";
  const endEdge = isRtl ? "left" : "right";
  if (placement.startsWith("top")) {
    if (placement.endsWith("start")) {
      return `bottom ${startEdge}`;
    }
    if (placement.endsWith("end")) {
      return `bottom ${endEdge}`;
    }
    return "bottom center";
  }
  if (placement.startsWith("bottom")) {
    if (placement.endsWith("start")) {
      return `top ${startEdge}`;
    }
    if (placement.endsWith("end")) {
      return `top ${endEdge}`;
    }
    return "top center";
  }
  if (placement.startsWith("left")) {
    return "right center";
  }
  return "left center";
}

function getHostDocument(): Document | null | undefined {
  return "document" in globalThis ? globalThis.document : undefined;
}

export function Popover(props: PopoverProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const tactile = useTactileFeedback();

  const arrowRecipe = useMemo(
    () =>
      resolveSurfaceRecipe(tokens, {
        scheme,
        tier: "floating",
        emphasis: "soft",
        tone: "neutral",
        state: "rest",
        reducedTransparency,
      }),
    [tokens, scheme, reducedTransparency],
  );

  const panelId = useId();
  const triggerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const restoreFocusRef = useRef<unknown>(null);
  const focusPanelOnOpenRef = useRef(false);
  const outsidePressRefs = useMemo(() => [triggerRef, panelRef], []);

  const [uncontrolledOpen, setUncontrolledOpen] = useState(props.defaultOpen === true);
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(DEFAULT_FLOATING_RECT);

  const isControlled = props.open !== undefined;
  const isOpen = props.open ?? uncontrolledOpen;
  const presence = usePresence(isOpen, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";
  const placement = props.placement ?? "bottom";
  const offset = props.offset ?? tokens.spacing["2"] ?? 8;
  const showArrow = props.showArrow === true;
  const closeOnEscape = props.closeOnEscape !== false;
  const closeOnOutsidePress = props.closeOnOutsidePress !== false;

  const { onOpenChange } = props;

  const setOpenState = useCallback(
    (nextOpen: boolean): void => {
      if (nextOpen !== isOpen) {
        tactile.trigger("impactLight");
      }
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      if (onOpenChange !== undefined) {
        onOpenChange(nextOpen);
      }
    },
    [isControlled, isOpen, onOpenChange, tactile],
  );

  const handleClose = useCallback((): void => {
    setOpenState(false);
  }, [setOpenState]);

  const handleToggle = useCallback((): void => {
    if (!isOpen) {
      restoreFocusRef.current = getHostDocument()?.activeElement ?? null;
      focusPanelOnOpenRef.current = true;
    }
    setOpenState(!isOpen);
  }, [isOpen, setOpenState]);

  // The panel is portaled to the end of the document, so Tab from the trigger would never reach
  // it. Opening from the trigger moves focus into the dialog; Escape hands it back.
  useEffect(() => {
    if (isOpen && focusPanelOnOpenRef.current) {
      focusPanelOnOpenRef.current = false;
      focusDomElement(panelRef.current);
    }
  }, [isOpen]);

  const handleKeyDown = useCallback(
    (event: PopoverKeyEvent): void => {
      if (event.key === "Escape" && isOpen && closeOnEscape) {
        event.preventDefault();
        // The panel is a React child of the wrapper even when portaled; without this the same
        // Escape is handled twice and onOpenChange(false) fires twice.
        event.stopPropagation();
        handleClose();
        focusDomElement(restoreFocusRef.current);
      }
    },
    [isOpen, closeOnEscape, handleClose],
  );

  useOutsidePress(outsidePressRefs, handleClose, isOpen && closeOnOutsidePress);

  const handleAnchorMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0 || rect.height > 0) {
      setAnchorRect(rect);
    }
  }, []);

  const handleFloatingMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0 || rect.height > 0) {
      setFloatingRect(rect);
    }
  }, []);

  const floatingPosition = useFloatingPosition({
    open: isOpen,
    anchorRect,
    floatingRect,
    placement,
    offset,
  });

  const isInline = props.portalDisabled ?? false;
  const panelLeft = isInline ? floatingPosition.x - anchorRect.x : floatingPosition.x;
  const panelTop = isInline ? floatingPosition.y - anchorRect.y : floatingPosition.y;

  const activePlacement = floatingPosition.placement;
  const panelRadius = tokens.radii.lg;
  const arrowBorderWidth = arrowRecipe.borderWidth;
  let arrowLeft: number | undefined = undefined;
  let arrowRight: number | undefined = undefined;
  let arrowTop: number | undefined = undefined;
  let arrowBottom: number | undefined = undefined;
  let arrowBorderStyle: PrimitiveStyle;

  if (activePlacement.startsWith("top")) {
    arrowBottom = -4;
    if (floatingPosition.arrowX !== null) {
      const minX = panelRadius + 6;
      const maxX = Math.max(minX, floatingRect.width - panelRadius - 6);
      const clampedX = Math.max(minX, Math.min(maxX, floatingPosition.arrowX));
      arrowLeft = clampedX - 4;
    }
    arrowBorderStyle = { borderBottomWidth: arrowBorderWidth, borderRightWidth: arrowBorderWidth };
  } else if (activePlacement.startsWith("bottom")) {
    arrowTop = -4;
    if (floatingPosition.arrowX !== null) {
      const minX = panelRadius + 6;
      const maxX = Math.max(minX, floatingRect.width - panelRadius - 6);
      const clampedX = Math.max(minX, Math.min(maxX, floatingPosition.arrowX));
      arrowLeft = clampedX - 4;
    }
    arrowBorderStyle = { borderTopWidth: arrowBorderWidth, borderLeftWidth: arrowBorderWidth };
  } else if (activePlacement.startsWith("left")) {
    arrowRight = -4;
    if (floatingPosition.arrowY !== null) {
      const minY = panelRadius + 6;
      const maxY = Math.max(minY, floatingRect.height - panelRadius - 6);
      const clampedY = Math.max(minY, Math.min(maxY, floatingPosition.arrowY));
      arrowTop = clampedY - 4;
    }
    arrowBorderStyle = { borderTopWidth: arrowBorderWidth, borderRightWidth: arrowBorderWidth };
  } else {
    arrowLeft = -4;
    if (floatingPosition.arrowY !== null) {
      const minY = panelRadius + 6;
      const maxY = Math.max(minY, floatingRect.height - panelRadius - 6);
      const clampedY = Math.max(minY, Math.min(maxY, floatingPosition.arrowY));
      arrowTop = clampedY - 4;
    }
    arrowBorderStyle = { borderBottomWidth: arrowBorderWidth, borderLeftWidth: arrowBorderWidth };
  }

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = { position: "relative", display: "inline-flex" };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  let panelAnimation: string | undefined;
  if (!isMotionReduced) {
    panelAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  return (
    <Box
      id={props.id}
      onKeyDown={handleKeyDown}
      ref={triggerRef}
      style={wrapperStyle}
      testId={props.testId}
    >
      <MeasuredView onMeasure={handleAnchorMeasure}>
        {isInteractiveTrigger(props.trigger) ? (
          <Box
            onClick={handleToggle}
            style={{ display: "inline-flex" }}
            testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
          >
            {props.trigger}
          </Box>
        ) : (
          <PressablePrimitive
            ariaControls={panelId}
            ariaExpanded={isOpen}
            ariaHasPopup="dialog"
            onPress={handleToggle}
            style={{
              display: "inline-flex",
              padding: 0,
              margin: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
            }}
            testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
            type="button"
          >
            {props.trigger}
          </PressablePrimitive>
        )}
      </MeasuredView>

      {presence.isMounted ? (
        <PortalPrimitive
          disabled={isInline}
          layer={config.layout.zIndex.popover}
          visible={presence.isMounted}
        >
          <Box
            style={{
              position: isInline ? "absolute" : "fixed",
              left: panelLeft,
              top: panelTop,
              zIndex: config.layout.zIndex.popover,
              minWidth: 180,
            }}
          >
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <Box
                ariaLabel={props.ariaLabel}
                id={panelId}
                onKeyDown={handleKeyDown}
                ref={panelRef}
                role="dialog"
                style={{
                  position: "relative",
                  outline: "none",
                  transformOrigin: resolvePopoverOrigin(activePlacement, isRtl),
                  animation: panelAnimation,
                }}
                tabIndex={-1}
                testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
              >
                <SurfaceFrame
                  emphasis="soft"
                  padding={tokens.spacing["3"] ?? 12}
                  radius={tokens.radii.lg}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["2"] ?? 8,
                  }}
                  tier="floating"
                  tone="neutral"
                >
                  {showArrow ? (
                    <Box
                      ariaHidden
                      style={{
                        position: "absolute",
                        width: 8,
                        height: 8,
                        boxSizing: "border-box",
                        transform: "rotate(45deg)",
                        backgroundColor: arrowRecipe.backgroundColor,
                        borderWidth: 0,
                        ...arrowBorderStyle,
                        borderStyle: arrowBorderWidth > 0 ? "solid" : "none",
                        borderColor: arrowRecipe.borderColor,
                        left: arrowLeft,
                        right: arrowRight,
                        top: arrowTop,
                        bottom: arrowBottom,
                      }}
                      testId={props.testId !== undefined ? `${props.testId}-arrow` : undefined}
                    />
                  ) : null}
                  {props.children}
                </SurfaceFrame>
              </Box>
            </MeasuredView>
          </Box>
        </PortalPrimitive>
      ) : null}
    </Box>
  );
}
