import {
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useMvcController } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  SlotPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  SurfaceRecipeController,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { ComponentTokenOverrideResolver } from "../../../shared/index.js";
import { defaultPopoverAnchorRect } from "../constants/default_popover_anchor_rect.js";
import { defaultPopoverFloatingRect } from "../constants/default_popover_floating_rect.js";
import { PopoverController } from "../controllers/popover_controller.js";
import { PopoverArrowStyleResolver } from "../styles/popover_arrow_style_resolver.js";
import { PopoverOriginStyleResolver } from "../styles/popover_origin_style_resolver.js";

import type { ReactElement } from "react";

import type { BoundingRect, DisclosureState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PopoverKeyEvent } from "../types/popover_key_event.js";
import type { PopoverProps } from "../types/popover_props.js";

export function Popover(props: PopoverProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency, direction } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";
  const tactile = useTactileFeedback();

  const arrowRecipe = useMemo(
    () =>
      SurfaceRecipeController.resolve(tokens, {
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
  const outsidePressRefs = useMemo(() => [triggerRef, panelRef], []);

  const [anchorRect, setAnchorRect] = useState<BoundingRect>(defaultPopoverAnchorRect);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(defaultPopoverFloatingRect);

  const placement = props.placement ?? "bottom";
  const offset = props.offset ?? tokens.spacing["2"] ?? 8;
  const showArrow = props.showArrow === true;
  const closeOnEscape = props.closeOnEscape !== false;
  const closeOnOutsidePress = props.closeOnOutsidePress !== false;
  const { onOpenChange } = props;

  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "Popover",
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange,
  });

  const [, controller] = useMvcController<DisclosureState, PopoverController>(
    () => new PopoverController(isOpen),
    (instance) => {
      instance.syncOptions({ controlledOpen: isOpen, closeOnEscape, onOpenChange: undefined });
    },
  );

  const presence = usePresence(isOpen, { exitDurationMs: 160, elementRef: panelRef });
  const isExiting = presence.phase === "exiting";

  const triggerTactile = useCallback((): void => {
    tactile.trigger("impactLight");
  }, [tactile]);

  const handleCloseOutside = useCallback((): void => {
    if (setOpen(false, "outside-press")) {
      controller.closePopover(triggerTactile);
    }
  }, [controller, setOpen, triggerTactile]);

  const handleToggle = useCallback((): void => {
    if (setOpen(!isOpen, "trigger-press")) {
      controller.togglePopover(triggerTactile);
    }
  }, [controller, isOpen, setOpen, triggerTactile]);

  useLayoutEffect(() => {
    if (isOpen) {
      controller.rememberFocus(triggerRef.current);
    }
  }, [controller, isOpen]);

  useEffect(() => {
    if (isOpen) {
      controller.consumeFocusPanelOnOpen(panelRef.current);
    }
  }, [controller, isOpen]);

  const handleKeyDown = useCallback(
    (event: PopoverKeyEvent): void => {
      // Something inside of the panel, such as an open select, has used the key.
      if (event.defaultPrevented === true) {
        return;
      }
      if (event.key === "Escape" && closeOnEscape && isOpen) {
        if (setOpen(false, "escape-key", event)) {
          controller.handleKeyDown(event, triggerTactile);
        }
        return;
      }
      controller.handleKeyDown(event, triggerTactile);
    },
    [closeOnEscape, controller, isOpen, setOpen, triggerTactile],
  );

  const isInline = props.portalDisabled ?? false;
  const handlePanelKeyDown = useCallback(
    (event: PopoverKeyEvent): void => {
      if (event.key === "Tab" && !isInline) {
        controller.handlePanelTab(event, panelRef.current);
        return;
      }
      handleKeyDown(event);
    },
    [controller, handleKeyDown, isInline],
  );

  useOutsidePress(outsidePressRefs, handleCloseOutside, isOpen && closeOnOutsidePress, {
    mode: props.outsidePressMode,
  });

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
    offset,
  });

  const panelLeft = isInline ? floatingPosition.x - anchorRect.x : floatingPosition.x;
  const panelTop = isInline ? floatingPosition.y - anchorRect.y : floatingPosition.y;

  const activePlacement = floatingPosition.placement;
  const resolvedPopoverRadius = ComponentTokenOverrideResolver.parseRadiusToken(
    config.defaults.tokens.popoverRadius,
    tokens.radii.lg,
  );
  const panelPadding = tokens.spacing["3"] ?? 12;
  const arrowStyle = PopoverArrowStyleResolver.resolve({
    placement: activePlacement,
    arrowX: floatingPosition.arrowX,
    arrowY: floatingPosition.arrowY,
    floatingWidth: floatingRect.width,
    floatingHeight: floatingRect.height,
    panelRadius: resolvedPopoverRadius,
    borderWidth: arrowRecipe.borderWidth,
  });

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

  // The panel only exists while it is open or closing.
  const controlledId = presence.isMounted ? panelId : undefined;
  const triggerIsDomElement =
    isValidElement(props.trigger) && typeof props.trigger.type === "string";
  const triggerIsInteractive =
    isValidElement(props.trigger) &&
    (!triggerIsDomElement || props.trigger.type === "button" || props.trigger.type === "a");
  const triggerTestId = props.testId !== undefined ? `${props.testId}-trigger` : undefined;
  const slotProps = triggerIsDomElement
    ? {
        "aria-controls": controlledId,
        "aria-expanded": isOpen,
        "aria-haspopup": "dialog",
        "data-testid": triggerTestId,
        onClick: handleToggle,
      }
    : {
        ariaControls: controlledId,
        ariaExpanded: isOpen,
        ariaHasPopup: "dialog",
        testId: triggerTestId,
        onPress: handleToggle,
        "aria-controls": controlledId,
        "aria-expanded": isOpen,
        "aria-haspopup": "dialog",
        "data-testid": triggerTestId,
        onClick: handleToggle,
      };

  return (
    <Box
      id={props.id}
      onKeyDown={handleKeyDown}
      ref={triggerRef}
      style={wrapperStyle}
      testId={props.testId}
    >
      <MeasuredView measureKey={isOpen} onMeasure={handleAnchorMeasure}>
        {triggerIsInteractive ? (
          <SlotPrimitive slotProps={slotProps}>{props.trigger}</SlotPrimitive>
        ) : (
          <PressablePrimitive
            ariaControls={controlledId}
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
          onRequestClose={closeOnOutsidePress ? handleCloseOutside : undefined}
          visible={presence.isMounted}
        >
          <Box
            dataAttributes={{
              ...presence.dataAttributes,
              ...floatingPosition.floatingDataAttributes,
            }}
            inert={presence.exitingProps.inert}
            style={{
              ...floatingPosition.floatingCssVars,
              position: isInline ? "absolute" : "fixed",
              left: panelLeft,
              top: panelTop,
              zIndex: config.layout.zIndex.popover,
              minWidth: 180,
              width: "max-content",
              maxWidth: floatingPosition.availableWidth,
              pointerEvents: presence.exitingProps.style?.pointerEvents,
            }}
          >
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <Box
                ariaLabel={props.ariaLabel}
                id={panelId}
                onKeyDown={handlePanelKeyDown}
                ref={panelRef}
                role="dialog"
                style={{
                  position: "relative",
                  outline: "none",
                  transformOrigin:
                    floatingPosition.transformOrigin.length > 0
                      ? floatingPosition.transformOrigin
                      : PopoverOriginStyleResolver.resolve({ placement: activePlacement, isRtl }),
                  animation: panelAnimation,
                }}
                tabIndex={-1}
                testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
              >
                <SurfaceFrame
                  emphasis="soft"
                  padding={panelPadding}
                  radius={resolvedPopoverRadius}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    maxHeight: floatingPosition.maxHeight,
                    boxSizing: "border-box",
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
                        ...arrowStyle.borderStyle,
                        borderStyle: arrowRecipe.borderWidth > 0 ? "solid" : "none",
                        borderColor: arrowRecipe.borderColor,
                        left: arrowStyle.left,
                        right: arrowStyle.right,
                        top: arrowStyle.top,
                        bottom: arrowStyle.bottom,
                        clipPath: arrowStyle.clipPath,
                      }}
                      testId={props.testId !== undefined ? `${props.testId}-arrow` : undefined}
                    />
                  ) : null}
                  {/* Scrolls instead of the frame, whose edge the arrow sticks out of. It reaches to
                      the edges of the frame, so that it does not cut off focus rings. */}
                  <Box
                    style={{
                      minHeight: 0,
                      margin: -panelPadding,
                      overflowY: floatingPosition.needsScroll ? "auto" : undefined,
                      borderRadius: Math.max(0, resolvedPopoverRadius - arrowRecipe.borderWidth),
                    }}
                  >
                    <Box
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: tokens.spacing["2"] ?? 8,
                        padding: panelPadding,
                      }}
                    >
                      {props.children}
                    </Box>
                  </Box>
                </SurfaceFrame>
              </Box>
            </MeasuredView>
          </Box>
        </PortalPrimitive>
      ) : null}
    </Box>
  );
}
