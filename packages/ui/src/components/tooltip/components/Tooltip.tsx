import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { DevDiagnosticsController, useMvcController } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import { Box, MeasuredView, PortalPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { CornerRadiusResolver } from "@voloux/ui/tokens";

import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import { ControlAttributesController, DomInteractionController } from "../../../shared/index.js";
import { defaultTooltipAnchorRect } from "../constants/default_tooltip_anchor_rect.js";
import { defaultTooltipFloatingRect } from "../constants/default_tooltip_floating_rect.js";
import { TooltipGroupContext } from "../context/tooltip_group_context.js";
import { TooltipController } from "../controllers/tooltip_controller.js";
import { TooltipOriginStyleResolver } from "../styles/tooltip_origin_style_resolver.js";

import type { ReactElement } from "react";

import type { BoundingRect, DisclosureState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TooltipKeyEvent } from "../types/tooltip_key_event.js";
import type { TooltipProps } from "../types/tooltip_props.js";

export function Tooltip(props: TooltipProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const { direction } = useVolouxContext();
  const groupController = useContext(TooltipGroupContext);
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";
  const tooltipId = useId();
  const contentRef = useRef<unknown>(null);

  const wasControlledRef = useRef(props.open !== undefined);
  useEffect(() => {
    const isControlled = props.open !== undefined;
    DevDiagnosticsController.warnControlledSwitch(
      "Tooltip",
      "open",
      wasControlledRef.current,
      isControlled,
    );
    wasControlledRef.current = isControlled;
  }, [props.open]);

  const [anchorRect, setAnchorRect] = useState<BoundingRect>(defaultTooltipAnchorRect);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(defaultTooltipFloatingRect);

  const isDisabled = props.disabled === true;
  const placement = props.placement ?? "top";
  const effectiveDelayMs =
    props.delayMs ?? (groupController === null ? config.defaults.tooltip.warmupDelayMs : undefined);

  const [, controller] = useMvcController<DisclosureState, TooltipController>(
    () => new TooltipController(props.open ?? props.defaultOpen === true),
    (instance) => {
      instance.syncOptions({
        tooltipId,
        controlledOpen: props.open,
        disabled: isDisabled,
        delayMs: effectiveDelayMs,
        groupController,
        onOpenChange: props.onOpenChange,
      });
    },
  );

  const isOpen = !isDisabled && (props.open ?? controller.isTooltipOpen());
  const isInstant = controller.wasOpenedInstantly();
  const presence = usePresence(isOpen, {
    exitDurationMs: isInstant ? 0 : 160,
    elementRef: contentRef,
  });
  const isExiting = presence.phase === "exiting";

  // A screen reader reads the description of the element that has the focus, not of one around it.
  const controlRef = useRef<unknown>(null);
  const controlAttributes = useMemo(() => new ControlAttributesController(), []);
  useLayoutEffect(() => {
    controlAttributes.describe(controlRef.current, isOpen ? tooltipId : undefined);
  }, [controlAttributes, isOpen, tooltipId]);

  const handlePointerEnter = useCallback((): void => {
    controller.handleEnter("hover");
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleEnter("focus");
  }, [controller]);

  const handlePointerLeave = useCallback((): void => {
    controller.handleLeave("hover");
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleLeave("blur");
  }, [controller]);

  const handleOutsidePress = useCallback((): void => {
    controller.handleLeave("outside-press");
  }, [controller]);

  const handleKeyDown = useCallback(
    (event: TooltipKeyEvent): void => {
      controller.handleKeyDown(event);
    },
    [controller],
  );

  useEffect(() => {
    const hostDocument = DomInteractionController.getHostDocument();
    if (!isOpen || hostDocument === undefined) {
      return undefined;
    }
    const onDocumentKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        controller.handleLeave("escape-key");
      }
    };
    hostDocument.addEventListener("keydown", onDocumentKeyDown);
    return (): void => {
      hostDocument.removeEventListener("keydown", onDocumentKeyDown);
    };
  }, [controller, isOpen]);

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
    direction,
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
  if (!isMotionReduced && !isInstant) {
    tooltipAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  return (
    <Box
      ariaDescribedBy={isOpen ? tooltipId : undefined}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={wrapperStyle}
      testId={props.testId}
    >
      <MeasuredView measureKey={isOpen} onMeasure={handleAnchorMeasure} ref={controlRef}>
        {props.children}
      </MeasuredView>
      {presence.isMounted ? (
        <PortalPrimitive
          disabled={isInline}
          layer={config.layout.zIndex.tooltip}
          onRequestClose={handleOutsidePress}
          visible={presence.isMounted}
        >
          <Box
            dataAttributes={{
              ...presence.dataAttributes,
              ...floatingPosition.floatingDataAttributes,
              "data-instant": isInstant ? "true" : undefined,
            }}
            inert={presence.exitingProps.inert}
            style={{
              ...floatingPosition.floatingCssVars,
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
                ref={contentRef}
                role="tooltip"
                style={{
                  transformOrigin:
                    floatingPosition.transformOrigin.length > 0
                      ? floatingPosition.transformOrigin
                      : TooltipOriginStyleResolver.resolve({
                          placement: floatingPosition.placement,
                          isRtl,
                        }),
                  animation: tooltipAnimation,
                }}
                testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
              >
                <SurfaceFrame
                  emphasis="solid"
                  padding={tokens.spacing["1.5"] ?? 6}
                  radius={CornerRadiusResolver.fit(tokens.radii.sm, tokens.spacing["1.5"] ?? 6)}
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
                      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                      textWrap: config.typography.textWrapBody,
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

// As the trigger of a popover, a tooltip leaves the press to the control inside of it.
Tooltip.wrapsTrigger = true;
