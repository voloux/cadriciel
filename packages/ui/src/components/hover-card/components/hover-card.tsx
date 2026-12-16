import { isValidElement, useCallback, useEffect, useId, useMemo, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import { Box, MeasuredView, PortalPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useHoverCardDisclosure } from "../hooks/use-hover-card-disclosure.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { HoverCardProps } from "../types/hover-card-props.js";

interface HoverCardKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

const DEFAULT_OPEN_DELAY_MS = 300;
const DEFAULT_CLOSE_DELAY_MS = 200;
const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 100, height: 32 };
const DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 280, height: 140 };

function resolveHoverCardOrigin(placement: string, isRtl: boolean): string {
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

export function HoverCard(props: HoverCardProps): ReactElement {
  const {
    trigger,
    content,
    open,
    defaultOpen,
    onOpenChange,
    openDelayMs = DEFAULT_OPEN_DELAY_MS,
    closeDelayMs = DEFAULT_CLOSE_DELAY_MS,
    placement = "bottom",
    disabled,
    portalDisabled,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const cardId = useId();
  const isDisabled = disabled === true;

  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(DEFAULT_FLOATING_RECT);

  const disclosure = useHoverCardDisclosure({
    open,
    defaultOpen,
    onOpenChange,
    openDelayMs,
    closeDelayMs,
    disabled: isDisabled,
  });

  const presence = usePresence(disclosure.isOpen, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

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

  const cardOffset = tokens.spacing["2"] ?? 8;

  const floatingPosition = useFloatingPosition({
    open: disclosure.isOpen,
    anchorRect,
    floatingRect,
    placement,
    offset: cardOffset,
  });

  const isInline = portalDisabled ?? false;

  const handleKeyDown = useCallback(
    (event: HoverCardKeyEvent): void => {
      if (event.key === "Escape" && disclosure.isOpen) {
        event.preventDefault();
        event.stopPropagation();
        disclosure.closeImmediately();
      }
    },
    [disclosure],
  );

  // A pointer-opened card has no focus inside it, so the handler above never sees the key.
  // Hover content must be dismissible from the keyboard wherever focus is (WCAG 1.4.13).
  const { isOpen: isCardOpen, closeImmediately } = disclosure;
  useEffect(() => {
    const hostDocument = getHostDocument();
    if (!isCardOpen || hostDocument === undefined || hostDocument === null) {
      return undefined;
    }
    const onDocumentKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        closeImmediately();
      }
    };
    hostDocument.addEventListener("keydown", onDocumentKeyDown);
    return (): void => {
      hostDocument.removeEventListener("keydown", onDocumentKeyDown);
    };
  }, [isCardOpen, closeImmediately]);

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "column",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [style]);

  const bridgeStyle: PrimitiveStyle = useMemo(
    () => ({
      position: isInline ? "absolute" : "fixed",
      left: isInline ? floatingPosition.x - anchorRect.x : floatingPosition.x,
      top: isInline ? floatingPosition.y - anchorRect.y : floatingPosition.y,
      zIndex: config.layout.zIndex.popover,
    }),
    [
      isInline,
      floatingPosition.x,
      floatingPosition.y,
      anchorRect.x,
      anchorRect.y,
      config.layout.zIndex.popover,
    ],
  );

  let triggerTabIndex: number | undefined = undefined;
  if (!isValidElement(trigger)) {
    triggerTabIndex = isDisabled ? -1 : 0;
  }

  let cardAnimation: string | undefined;
  if (!isMotionReduced) {
    cardAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  const hoverBridgeStyle = useMemo((): PrimitiveStyle => {
    const activePlacement = floatingPosition.placement;
    if (activePlacement.startsWith("top")) {
      return { position: "absolute", bottom: -cardOffset, left: 0, right: 0, height: cardOffset };
    }
    if (activePlacement.startsWith("bottom")) {
      return { position: "absolute", top: -cardOffset, left: 0, right: 0, height: cardOffset };
    }
    if (activePlacement.startsWith("left")) {
      return { position: "absolute", right: -cardOffset, top: 0, bottom: 0, width: cardOffset };
    }
    return { position: "absolute", left: -cardOffset, top: 0, bottom: 0, width: cardOffset };
  }, [floatingPosition.placement, cardOffset]);

  return (
    <Box id={id} onKeyDown={handleKeyDown} ref={ref} style={containerStyle} testId={testId}>
      <MeasuredView onMeasure={handleAnchorMeasure}>
        <Box
          ariaDescribedBy={disclosure.isOpen ? cardId : undefined}
          onBlur={disclosure.handleBlur}
          onFocus={disclosure.handleFocus}
          onPointerEnter={disclosure.handleTriggerPointerEnter}
          onPointerLeave={disclosure.handleTriggerPointerLeave}
          style={{ display: "inline-flex" }}
          tabIndex={triggerTabIndex}
          testId={testId !== undefined ? `${testId}-trigger` : undefined}
        >
          {trigger}
        </Box>
      </MeasuredView>

      {presence.isMounted ? (
        <PortalPrimitive
          disabled={isInline}
          layer={config.layout.zIndex.popover}
          visible={presence.isMounted}
        >
          <Box
            onBlur={disclosure.handleBlur}
            onFocus={disclosure.handleFocus}
            onKeyDown={handleKeyDown}
            onPointerEnter={disclosure.handleContentPointerEnter}
            onPointerLeave={disclosure.handleContentPointerLeave}
            style={bridgeStyle}
          >
            <Box ariaHidden style={hoverBridgeStyle} />
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <SurfaceFrame
                emphasis="soft"
                padding={tokens.spacing["3"] ?? 12}
                radius={tokens.radii.lg}
                style={{
                  minWidth: 240,
                  maxWidth: 340,
                  boxSizing: "border-box",
                  transformOrigin: resolveHoverCardOrigin(floatingPosition.placement, isRtl),
                  animation: cardAnimation,
                }}
                tier="floating"
                tone="neutral"
              >
                <Box
                  ariaLabel={ariaLabel ?? "Preview card"}
                  id={cardId}
                  role="region"
                  testId={testId !== undefined ? `${testId}-content` : undefined}
                >
                  {content}
                </Box>
              </SurfaceFrame>
            </MeasuredView>
          </Box>
        </PortalPrimitive>
      ) : null}
    </Box>
  );
}
