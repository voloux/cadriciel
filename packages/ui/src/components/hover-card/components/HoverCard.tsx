import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { GesturePhysicsController, NestedEventGuard } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import { Box, MeasuredView, PortalPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import {
  ComponentTokenOverrideResolver,
  ControlAttributesController,
  DomInteractionController,
  HintController,
  TriggerContent,
  useTrigger,
} from "../../../shared/index.js";
import { defaultHoverCardAnchorRect } from "../constants/default_hover_card_anchor_rect.js";
import { defaultHoverCardCloseDelayMs } from "../constants/default_hover_card_close_delay_ms.js";
import { defaultHoverCardFloatingRect } from "../constants/default_hover_card_floating_rect.js";
import { defaultHoverCardOpenDelayMs } from "../constants/default_hover_card_open_delay_ms.js";
import { useHoverCardDisclosure } from "../hooks/use_hover_card_disclosure.js";
import { HoverCardOriginStyleResolver } from "../styles/hover_card_origin_style_resolver.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { HoverCardKeyEvent } from "../types/hover_card_key_event.js";
import type { HoverCardProps } from "../types/hover_card_props.js";

export function HoverCard(props: HoverCardProps): ReactElement {
  const {
    trigger,
    content,
    open,
    defaultOpen,
    onOpenChange,
    openDelayMs = defaultHoverCardOpenDelayMs,
    closeDelayMs = defaultHoverCardCloseDelayMs,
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
  const { direction } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";
  const cardId = useId();
  const isDisabled = disabled === true;
  const panelRef = useRef<unknown>(null);
  const lastLeavePointRef = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const lastMovePointRef = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const corridorActiveRef = useRef(false);

  const [anchorRect, setAnchorRect] = useState<BoundingRect>(defaultHoverCardAnchorRect);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(defaultHoverCardFloatingRect);

  const disclosure = useHoverCardDisclosure({
    open,
    defaultOpen,
    onOpenChange,
    openDelayMs,
    closeDelayMs,
    disabled: isDisabled,
  });

  const presence = usePresence(disclosure.isOpen, { exitDurationMs: 160, elementRef: panelRef });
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
    direction,
    offset: cardOffset,
  });

  const isInline = portalDisabled ?? false;

  const handleKeyDown = useCallback(
    (event: HoverCardKeyEvent): void => {
      if (
        event.key === "Escape" &&
        event.defaultPrevented !== true &&
        disclosure.isOpen &&
        !HintController.hasOpenPanel(panelRef.current)
      ) {
        event.preventDefault();
        event.stopPropagation();
        disclosure.closeImmediately();
      }
    },
    [disclosure],
  );

  const {
    isOpen: isCardOpen,
    closeImmediately,
    handleFocus: rawFocus,
    handleTriggerPointerEnter: rawTriggerPointerEnter,
    handleTriggerPointerLeave: rawTriggerPointerLeave,
    handleContentPointerEnter: rawContentPointerEnter,
  } = disclosure;

  const handleTriggerPointerEnter = useCallback(
    (event: object): void => {
      if (HintController.mayShowOnHover(event)) {
        rawTriggerPointerEnter();
      }
    },
    [rawTriggerPointerEnter],
  );

  const handleTriggerFocus = useCallback(
    (event: object): void => {
      if (HintController.mayShowOnFocus(event)) {
        rawFocus();
      } else if (NestedEventGuard.isFromPanel(event)) {
        closeImmediately("blur");
      }
    },
    [closeImmediately, rawFocus],
  );

  // The card stays while a link is pressed, but would lie over a menu that the trigger opens.
  const handleTriggerUse = useCallback(
    (event: object): void => {
      if (HintController.opensPanel(event) && HintController.isUsed(event)) {
        closeImmediately("trigger-press");
      }
    },
    [closeImmediately],
  );

  const handleRequestClose = useCallback((): void => {
    closeImmediately();
  }, [closeImmediately]);

  const handleTriggerPointerLeave = useCallback(
    (event?: { readonly clientX?: number; readonly clientY?: number }): void => {
      if (isCardOpen && event?.clientX !== undefined && event.clientY !== undefined) {
        const leavePt = { x: event.clientX, y: event.clientY };
        lastLeavePointRef.current = leavePt;
        lastMovePointRef.current = leavePt;
        corridorActiveRef.current = true;
      }
      rawTriggerPointerLeave();
    },
    [isCardOpen, rawTriggerPointerLeave],
  );

  const handleContentPointerEnter = useCallback((): void => {
    corridorActiveRef.current = false;
    lastLeavePointRef.current = null;
    lastMovePointRef.current = null;
    rawContentPointerEnter();
  }, [rawContentPointerEnter]);

  useEffect(
    () =>
      isCardOpen
        ? HintController.watchEscape(() => panelRef.current, handleRequestClose)
        : undefined,
    [handleRequestClose, isCardOpen],
  );

  useEffect(() => {
    const hostDocument = DomInteractionController.getHostDocument();
    if (!isCardOpen || hostDocument === undefined) {
      corridorActiveRef.current = false;
      return undefined;
    }
    const onDocumentPointerMove = (event: PointerEvent): void => {
      if (!corridorActiveRef.current) {
        return;
      }
      const origin = lastLeavePointRef.current;
      const prev = lastMovePointRef.current ?? origin;
      const panelNode = panelRef.current;
      const getRect: unknown =
        panelNode !== null && typeof panelNode === "object"
          ? Reflect.get(panelNode, "getBoundingClientRect")
          : undefined;
      if (origin === null || prev === null || typeof getRect !== "function") {
        return;
      }
      const rawRect: unknown = Reflect.apply(getRect, panelNode, []);
      if (rawRect === null || typeof rawRect !== "object") {
        return;
      }
      const leftVal: unknown = Reflect.get(rawRect, "left");
      const topVal: unknown = Reflect.get(rawRect, "top");
      const widthVal: unknown = Reflect.get(rawRect, "width");
      const heightVal: unknown = Reflect.get(rawRect, "height");
      if (
        typeof leftVal !== "number" ||
        typeof topVal !== "number" ||
        typeof widthVal !== "number" ||
        typeof heightVal !== "number"
      ) {
        return;
      }
      const targetRect = { x: leftVal, y: topVal, width: widthVal, height: heightVal };
      const nextPt = { x: event.clientX, y: event.clientY };
      lastMovePointRef.current = nextPt;
      const inCorridor = GesturePhysicsController.isPointInSafeHoverCorridor(
        nextPt,
        origin,
        targetRect,
        12,
      );
      const movingToward = GesturePhysicsController.isPointerMovingTowardRect(
        prev,
        nextPt,
        targetRect,
      );
      if (inCorridor && movingToward) {
        // Starts the closing delay again, so that the card also closes under a mouse that stops.
        rawContentPointerEnter();
        rawTriggerPointerLeave();
      } else if (!inCorridor) {
        corridorActiveRef.current = false;
        rawTriggerPointerLeave();
      }
    };
    hostDocument.addEventListener("pointermove", onDocumentPointerMove);
    return (): void => {
      hostDocument.removeEventListener("pointermove", onDocumentPointerMove);
    };
  }, [isCardOpen, rawContentPointerEnter, rawTriggerPointerLeave]);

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
      ...floatingPosition.floatingCssVars,
      position: isInline ? "absolute" : "fixed",
      left: isInline ? floatingPosition.x - anchorRect.x : floatingPosition.x,
      top: isInline ? floatingPosition.y - anchorRect.y : floatingPosition.y,
      width: "max-content",
      maxWidth: floatingPosition.availableWidth,
      zIndex: config.layout.zIndex.popover,
      pointerEvents: presence.exitingProps.style?.pointerEvents,
    }),
    [
      floatingPosition.floatingCssVars,
      isInline,
      floatingPosition.x,
      floatingPosition.y,
      floatingPosition.availableWidth,
      anchorRect.x,
      anchorRect.y,
      config.layout.zIndex.popover,
      presence.exitingProps.style?.pointerEvents,
    ],
  );

  // Keyboard users can only reach the card through something that takes the focus.
  const resolvedTrigger = useTrigger(trigger);
  const isTriggerFocusable = resolvedTrigger.kind !== "content";
  let triggerTabIndex: number | undefined = undefined;
  if (!isTriggerFocusable) {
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

  const triggerTestId = testId !== undefined ? `${testId}-trigger` : undefined;
  const triggerDescribedBy = disclosure.isOpen ? cardId : undefined;
  const triggerNodeRef = useRef<unknown>(null);
  const controlAttributes = useMemo(() => new ControlAttributesController(), []);
  useLayoutEffect(() => {
    controlAttributes.describe(triggerNodeRef.current, triggerDescribedBy);
  }, [controlAttributes, triggerDescribedBy]);

  return (
    <Box id={id} ref={ref} style={containerStyle} testId={testId}>
      <MeasuredView
        measureKey={disclosure.isOpen}
        onMeasure={handleAnchorMeasure}
        ref={triggerNodeRef}
      >
        <Box
          ariaDescribedBy={isTriggerFocusable ? undefined : triggerDescribedBy}
          as={isTriggerFocusable || resolvedTrigger.isComponent ? "span" : "div"}
          onBlur={disclosure.handleBlur}
          onFocus={handleTriggerFocus}
          onKeyDown={handleTriggerUse}
          onPointerDown={handleTriggerUse}
          onPointerEnter={handleTriggerPointerEnter}
          onPointerLeave={handleTriggerPointerLeave}
          ref={resolvedTrigger.attachNode}
          style={{ display: "inline-flex" }}
          tabIndex={triggerTabIndex}
          testId={isTriggerFocusable ? undefined : triggerTestId}
        >
          <TriggerContent
            slotProps={
              isTriggerFocusable
                ? {
                    "data-testid": triggerTestId,
                    ...(resolvedTrigger.isComponent ? { testId: triggerTestId } : {}),
                  }
                : undefined
            }
            trigger={resolvedTrigger}
          />
        </Box>
      </MeasuredView>

      {presence.isMounted ? (
        <PortalPrimitive
          disabled={isInline}
          layer={config.layout.zIndex.popover}
          onRequestClose={handleRequestClose}
          visible={presence.isMounted}
        >
          <Box
            dataAttributes={{
              ...presence.dataAttributes,
              ...floatingPosition.floatingDataAttributes,
            }}
            inert={presence.exitingProps.inert}
            onBlur={disclosure.handleBlur}
            onFocus={disclosure.handleFocus}
            onKeyDown={handleKeyDown}
            onPointerEnter={handleContentPointerEnter}
            onPointerLeave={disclosure.handleContentPointerLeave}
            ref={panelRef}
            style={bridgeStyle}
          >
            <Box ariaHidden style={hoverBridgeStyle} />
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <SurfaceFrame
                emphasis="soft"
                padding={tokens.spacing["3"] ?? 12}
                radius={ComponentTokenOverrideResolver.parseRadiusToken(
                  config.defaults.tokens.popoverRadius,
                  tokens.radii.lg,
                )}
                style={{
                  minWidth: 240,
                  maxWidth: 340,
                  maxHeight: floatingPosition.maxHeight,
                  overflowY: floatingPosition.needsScroll ? "auto" : undefined,
                  boxSizing: "border-box",
                  transformOrigin:
                    floatingPosition.transformOrigin.length > 0
                      ? floatingPosition.transformOrigin
                      : HoverCardOriginStyleResolver.resolve({
                          placement: floatingPosition.placement,
                          isRtl,
                        }),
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
