import { isValidElement, useCallback, useId, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  useOutsidePress,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/core";
import type { PrimitiveStyle } from "@voloux/primitives";

import type { PopoverProps } from "../types/popover-props.js";

interface PopoverKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 100, height: 36 };
const DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 220, height: 120 };

function isInteractiveTrigger(node: unknown): boolean {
  if (!isValidElement(node)) {
    return false;
  }
  return typeof node.type !== "string" || node.type === "button" || node.type === "a";
}

function resolvePopoverOrigin(placement: string): string {
  if (placement.startsWith("top")) {
    if (placement.endsWith("start")) {
      return "bottom left";
    }
    if (placement.endsWith("end")) {
      return "bottom right";
    }
    return "bottom center";
  }
  if (placement.startsWith("bottom")) {
    if (placement.endsWith("start")) {
      return "top left";
    }
    if (placement.endsWith("end")) {
      return "top right";
    }
    return "top center";
  }
  if (placement.startsWith("left")) {
    return "right center";
  }
  return "left center";
}

export function Popover(props: PopoverProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";

  const panelId = useId();
  const triggerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const outsidePressRefs = useMemo(() => [triggerRef, panelRef], []);

  const [uncontrolledOpen, setUncontrolledOpen] = useState(props.defaultOpen === true);
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(DEFAULT_FLOATING_RECT);

  const isControlled = props.open !== undefined;
  const isOpen = props.open ?? uncontrolledOpen;
  const presence = usePresence(isOpen, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";
  const placement = props.placement ?? "bottom";
  const offset = props.offset ?? 8;
  const showArrow = props.showArrow === true;
  const closeOnEscape = props.closeOnEscape !== false;
  const closeOnOutsidePress = props.closeOnOutsidePress !== false;

  const { onOpenChange } = props;

  const setOpenState = useCallback(
    (nextOpen: boolean): void => {
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      if (onOpenChange !== undefined) {
        onOpenChange(nextOpen);
      }
    },
    [isControlled, onOpenChange],
  );

  const handleClose = useCallback((): void => {
    setOpenState(false);
  }, [setOpenState]);

  const handleToggle = useCallback((): void => {
    setOpenState(!isOpen);
  }, [isOpen, setOpenState]);

  const handleKeyDown = useCallback(
    (event: PopoverKeyEvent): void => {
      if (event.key === "Escape" && isOpen && closeOnEscape) {
        event.preventDefault();
        handleClose();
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

  const isInline = props.portalDisabled ?? true;
  const panelLeft = isInline ? floatingPosition.x - anchorRect.x : floatingPosition.x;
  const panelTop = isInline ? floatingPosition.y - anchorRect.y : floatingPosition.y;

  const activePlacement = floatingPosition.placement;
  let arrowLeft: number | undefined = undefined;
  let arrowRight: number | undefined = undefined;
  let arrowTop: number | undefined = undefined;
  let arrowBottom: number | undefined = undefined;

  if (activePlacement.startsWith("top")) {
    arrowBottom = -4;
    arrowLeft = floatingPosition.arrowX !== null ? floatingPosition.arrowX - 4 : undefined;
  } else if (activePlacement.startsWith("bottom")) {
    arrowTop = -4;
    arrowLeft = floatingPosition.arrowX !== null ? floatingPosition.arrowX - 4 : undefined;
  } else if (activePlacement.startsWith("left")) {
    arrowRight = -4;
    arrowTop = floatingPosition.arrowY !== null ? floatingPosition.arrowY - 4 : undefined;
  } else {
    arrowLeft = -4;
    arrowTop = floatingPosition.arrowY !== null ? floatingPosition.arrowY - 4 : undefined;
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
        <PortalPrimitive disabled={isInline} visible={presence.isMounted}>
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
                  transformOrigin: resolvePopoverOrigin(activePlacement),
                  animation: panelAnimation,
                }}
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
                        transform: "rotate(45deg)",
                        backgroundColor: schemeTokens.canvas,
                        borderWidth: 1,
                        borderStyle: "solid",
                        borderColor: schemeTokens.borderSubtle,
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
