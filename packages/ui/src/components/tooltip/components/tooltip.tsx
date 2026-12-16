import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { createTooltipGroupMachine } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import { Box, MeasuredView, PortalPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { sharedTooltipGroup } from "../constants/shared-tooltip-group.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TooltipProps } from "../types/tooltip-props.js";

interface TooltipKeyEvent {
  readonly key: string;
}

const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 80, height: 32 };
const DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 120, height: 28 };
const WARM_GROUP_WINDOW_MS = 300;
let lastTooltipCloseAtMs = 0;

function resolveTooltipOrigin(placement: string, isRtl: boolean): string {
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

export function Tooltip(props: TooltipProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const tooltipId = useId();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(DEFAULT_FLOATING_RECT);

  const isControlled = props.open !== undefined;
  const isDisabled = props.disabled === true;
  const isOpen = !isDisabled && (props.open ?? uncontrolledOpen);
  const presence = usePresence(isOpen, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";
  const placement = props.placement ?? "top";

  const groupMachine = useMemo(() => {
    if (props.delayMs !== undefined) {
      return createTooltipGroupMachine({ warmupDelayMs: props.delayMs });
    }
    return sharedTooltipGroup;
  }, [props.delayMs]);

  const clearPendingTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      clearPendingTimer();
      groupMachine.leave(tooltipId, Date.now());
    },
    [clearPendingTimer, groupMachine, tooltipId],
  );

  const handleEnter = useCallback((): void => {
    if (isDisabled || isControlled) {
      return;
    }
    clearPendingTimer();
    const now = Date.now();
    const isWarmGroup = now - lastTooltipCloseAtMs <= WARM_GROUP_WINDOW_MS;
    const decision = groupMachine.enter(tooltipId, now);
    if (isWarmGroup || decision.openImmediately || decision.delayMs <= 0) {
      groupMachine.commitOpen(tooltipId, now);
      setUncontrolledOpen(true);
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const committed = groupMachine.commitOpen(tooltipId, Date.now());
      if (committed === tooltipId) {
        setUncontrolledOpen(true);
      }
    }, decision.delayMs);
  }, [isDisabled, isControlled, clearPendingTimer, groupMachine, tooltipId]);

  const handleLeave = useCallback((): void => {
    clearPendingTimer();
    const now = Date.now();
    groupMachine.leave(tooltipId, now);
    if (isOpen) {
      lastTooltipCloseAtMs = now;
    }
    if (!isControlled) {
      setUncontrolledOpen(false);
    }
  }, [clearPendingTimer, groupMachine, tooltipId, isOpen, isControlled]);

  const handleKeyDown = useCallback(
    (event: TooltipKeyEvent): void => {
      if (event.key === "Escape" && isOpen) {
        handleLeave();
      }
    },
    [isOpen, handleLeave],
  );

  // A pointer-opened tooltip has no focus inside its wrapper, so the handler above never sees
  // the key. Hover content must be dismissible from the keyboard wherever focus is (WCAG 1.4.13).
  useEffect(() => {
    const hostDocument = getHostDocument();
    if (!isOpen || hostDocument === undefined || hostDocument === null) {
      return undefined;
    }
    const onDocumentKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        handleLeave();
      }
    };
    hostDocument.addEventListener("keydown", onDocumentKeyDown);
    return (): void => {
      hostDocument.removeEventListener("keydown", onDocumentKeyDown);
    };
  }, [isOpen, handleLeave]);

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
    offset: tokens.spacing["1.5"] ?? 6,
  });

  const isInline = props.portalDisabled ?? false;
  const tooltipLeft = isInline ? floatingPosition.x - anchorRect.x : floatingPosition.x;
  const tooltipTop = isInline ? floatingPosition.y - anchorRect.y : floatingPosition.y;

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  let tooltipAnimation: string | undefined;
  if (!isMotionReduced) {
    tooltipAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  return (
    <Box
      ariaDescribedBy={isOpen ? tooltipId : undefined}
      id={props.id}
      onBlur={handleLeave}
      onFocus={handleEnter}
      onKeyDown={handleKeyDown}
      onPointerEnter={handleEnter}
      onPointerLeave={handleLeave}
      style={wrapperStyle}
      testId={props.testId}
    >
      <MeasuredView onMeasure={handleAnchorMeasure}>{props.children}</MeasuredView>
      {presence.isMounted ? (
        <PortalPrimitive
          disabled={isInline}
          layer={config.layout.zIndex.tooltip}
          visible={presence.isMounted}
        >
          <Box
            style={{
              position: isInline ? "absolute" : "fixed",
              left: tooltipLeft,
              top: tooltipTop,
              zIndex: config.layout.zIndex.tooltip,
              pointerEvents: "none",
            }}
            testId={props.testId !== undefined ? `${props.testId}-layer` : undefined}
          >
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <Box
                id={tooltipId}
                role="tooltip"
                style={{
                  transformOrigin: resolveTooltipOrigin(floatingPosition.placement, isRtl),
                  animation: tooltipAnimation,
                }}
                testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
              >
                <SurfaceFrame
                  emphasis="solid"
                  padding={tokens.spacing["1.5"] ?? 6}
                  radius={tokens.radii.sm}
                  style={{
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    maxWidth: 260,
                    whiteSpace: "normal",
                  }}
                  tier="inverted"
                  tone="neutral"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      lineHeight: `${tokens.typography.xs.lineHeight}px`,
                    }}
                  >
                    {props.content}
                  </TextPrimitive>
                </SurfaceFrame>
              </Box>
            </MeasuredView>
          </Box>
        </PortalPrimitive>
      ) : null}
    </Box>
  );
}
