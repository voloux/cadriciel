import {
  isValidElement,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useMvcController } from "@voloux/ui/core";
import { useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  SlotPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxContext, useVolouxTokens } from "@voloux/ui/surface";

import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import { defaultDropdownMenuAnchorRect } from "../constants/default_dropdown_menu_anchor_rect.js";
import { defaultDropdownMenuFloatingRect } from "../constants/default_dropdown_menu_floating_rect.js";
import { DropdownMenuController } from "../controllers/dropdown_menu_controller.js";
import { DropdownMenuOriginStyleResolver } from "../styles/dropdown_menu_origin_style_resolver.js";
import { DropdownMenuPanel } from "./DropdownMenuPanel.js";

import type { ReactElement } from "react";

import type { BoundingRect, DisclosureState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DropdownMenuItem } from "../types/dropdown_menu_item.js";
import type { DropdownMenuProps } from "../types/dropdown_menu_props.js";
import type { DropdownMenuTriggerKeyEvent } from "../types/dropdown_menu_trigger_key_event.js";

export function DropdownMenu(props: DropdownMenuProps): ReactElement {
  const {
    trigger,
    items,
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
    onSelect,
    align = "start",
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
  const haptics = useHaptics(config.interaction.haptics);
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";
  const openOnPointerDown = config.interaction.menuOpenOnPointerDown;

  const menuId = useId();
  const containerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const openedByPointerDownRef = useRef(false);
  const [dragSelectActive, setDragSelectActive] = useState(false);
  const outsidePressRefs = useMemo(() => [containerRef, panelRef], []);

  const [anchorRect, setAnchorRect] = useState<BoundingRect>(defaultDropdownMenuAnchorRect);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(defaultDropdownMenuFloatingRect);
  const isDisabled = disabled === true;

  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "DropdownMenu",
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
  });

  const [, controller] = useMvcController<DisclosureState, DropdownMenuController>(
    () => new DropdownMenuController(isOpen),
    (instance) => {
      instance.syncOptions({
        controlledOpen: isOpen,
        disabled: isDisabled,
        onOpenChange: undefined,
        onSelect,
      });
    },
  );

  const presence = usePresence(isOpen, { exitDurationMs: 160, elementRef: panelRef });
  const isExiting = presence.phase === "exiting";

  const triggerSelectionHaptic = useCallback((): void => {
    haptics.trigger("selection");
  }, [haptics]);

  const closeMenuOutside = useCallback((): void => {
    openedByPointerDownRef.current = false;
    setDragSelectActive(false);
    if (setOpen(false, "outside-press")) {
      controller.closeMenu();
    }
  }, [controller, setOpen]);

  const closeMenuAndRestoreFocus = useCallback((): void => {
    openedByPointerDownRef.current = false;
    setDragSelectActive(false);
    if (setOpen(false, "escape-key")) {
      controller.closeMenuAndRestoreFocus();
    }
  }, [controller, setOpen]);

  useOutsidePress(outsidePressRefs, closeMenuOutside, isOpen, { mode: props.outsidePressMode });

  // Runs before the panel's own effect moves focus to an item, however the menu was opened.
  useLayoutEffect(() => {
    if (isOpen) {
      controller.rememberFocus(containerRef.current);
    }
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

  const handleTriggerPointerDown = useCallback(
    (event: { readonly button?: number; readonly pointerType?: string }): void => {
      if (!openOnPointerDown || isDisabled || isOpen) {
        return;
      }
      if (event.button !== undefined && event.button !== 0) {
        return;
      }
      if (event.pointerType === "touch") {
        return;
      }
      if (setOpen(true, "trigger-press", event)) {
        openedByPointerDownRef.current = true;
        setDragSelectActive(true);
        controller.toggleMenu(triggerSelectionHaptic);
      }
    },
    [controller, isDisabled, isOpen, openOnPointerDown, setOpen, triggerSelectionHaptic],
  );

  const handleToggle = useCallback((): void => {
    if (openedByPointerDownRef.current) {
      openedByPointerDownRef.current = false;
      setDragSelectActive(false);
      return;
    }
    if (isDisabled) {
      return;
    }
    if (setOpen(!isOpen, "trigger-press")) {
      controller.toggleMenu(triggerSelectionHaptic);
    }
  }, [controller, isDisabled, isOpen, setOpen, triggerSelectionHaptic]);

  const handleTriggerKeyDown = useCallback(
    (event: DropdownMenuTriggerKeyEvent): void => {
      if (
        !isDisabled &&
        !isOpen &&
        (event.key === "ArrowDown" ||
          event.key === "ArrowUp" ||
          event.key === "Enter" ||
          event.key === " ")
      ) {
        if (setOpen(true, "trigger-press", event)) {
          controller.handleTriggerKeyDown(event);
        }
        return;
      }
      controller.handleTriggerKeyDown(event);
    },
    [controller, isDisabled, isOpen, setOpen],
  );

  const handleSelectItem = useCallback(
    (item: DropdownMenuItem): void => {
      openedByPointerDownRef.current = false;
      setDragSelectActive(false);
      setOpen(false, "item-press");
      controller.selectItem(item, triggerSelectionHaptic);
    },
    [controller, setOpen, triggerSelectionHaptic],
  );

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

  const floatingPosition = useFloatingPosition({
    open: isOpen,
    anchorRect,
    floatingRect,
    placement: align === "end" ? "bottom-end" : "bottom-start",
    direction,
    offset: tokens.spacing["1.5"] ?? 6,
  });

  const isInline = portalDisabled ?? false;

  const panelWrapperStyle: PrimitiveStyle = useMemo(() => {
    let animation: string | undefined;
    if (!isMotionReduced) {
      animation = isExiting
        ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
    return {
      ...floatingPosition.floatingCssVars,
      position: isInline ? "absolute" : "fixed",
      left: isInline ? floatingPosition.x - anchorRect.x : floatingPosition.x,
      top: isInline ? floatingPosition.y - anchorRect.y : floatingPosition.y,
      zIndex: config.layout.zIndex.dropdown,
      pointerEvents: presence.exitingProps.style?.pointerEvents,
      transformOrigin:
        floatingPosition.transformOrigin.length > 0
          ? floatingPosition.transformOrigin
          : DropdownMenuOriginStyleResolver.resolve({
              placement: floatingPosition.placement,
              isRtl,
            }),
      animation,
    };
  }, [
    isInline,
    floatingPosition.floatingCssVars,
    floatingPosition.x,
    floatingPosition.y,
    floatingPosition.placement,
    floatingPosition.transformOrigin,
    anchorRect.x,
    anchorRect.y,
    config.layout.zIndex.dropdown,
    presence.exitingProps.style?.pointerEvents,
    isMotionReduced,
    isExiting,
    isRtl,
  ]);

  // The panel only exists while it is open or closing.
  const controlledId = presence.isMounted ? menuId : undefined;
  const triggerIsDomElement = isValidElement(trigger) && typeof trigger.type === "string";
  const triggerIsInteractive =
    isValidElement(trigger) &&
    (!triggerIsDomElement || trigger.type === "button" || trigger.type === "a");
  const triggerTestId = testId !== undefined ? `${testId}-trigger` : undefined;
  const triggerSlotProps = triggerIsDomElement
    ? {
        "aria-controls": controlledId,
        "aria-expanded": isOpen,
        "aria-haspopup": "menu",
        "data-testid": triggerTestId,
        onClick: handleToggle,
      }
    : {
        ariaControls: controlledId,
        ariaExpanded: isOpen,
        ariaHasPopup: "menu",
        testId: triggerTestId,
        onPress: handleToggle,
        "aria-controls": controlledId,
        "aria-expanded": isOpen,
        "aria-haspopup": "menu",
        "data-testid": triggerTestId,
        onClick: handleToggle,
      };

  return (
    <Box id={id} ref={containerRef} style={containerStyle} testId={testId}>
      <MeasuredView measureKey={isOpen} onMeasure={handleAnchorMeasure}>
        {triggerIsInteractive ? (
          <Box
            as="span"
            onKeyDown={handleTriggerKeyDown}
            onPointerDown={handleTriggerPointerDown}
            style={{ display: "inline-flex" }}
          >
            <SlotPrimitive ref={ref} slotProps={triggerSlotProps}>
              {trigger}
            </SlotPrimitive>
          </Box>
        ) : (
          <PressablePrimitive
            ariaControls={controlledId}
            ariaExpanded={isOpen}
            ariaHasPopup="menu"
            ariaLabel={ariaLabel}
            disabled={isDisabled}
            onKeyDown={handleTriggerKeyDown}
            onPress={handleToggle}
            onPressIn={
              openOnPointerDown
                ? (): void => {
                    handleTriggerPointerDown({ button: 0, pointerType: "mouse" });
                  }
                : undefined
            }
            ref={ref}
            style={{
              display: "inline-flex",
              padding: 0,
              margin: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
            }}
            testId={testId !== undefined ? `${testId}-trigger` : undefined}
            type="button"
          >
            {trigger}
          </PressablePrimitive>
        )}
      </MeasuredView>

      {presence.isMounted ? (
        <PortalPrimitive
          disabled={isInline}
          layer={config.layout.zIndex.dropdown}
          visible={presence.isMounted}
        >
          <Box
            dataAttributes={{
              ...presence.dataAttributes,
              ...floatingPosition.floatingDataAttributes,
            }}
            inert={presence.exitingProps.inert}
            ref={panelRef}
            style={panelWrapperStyle}
          >
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <DropdownMenuPanel
                ariaLabel={ariaLabel}
                items={items}
                level={0}
                menuId={menuId}
                onCloseAll={closeMenuAndRestoreFocus}
                onCloseLevel={closeMenuAndRestoreFocus}
                onSelectItem={handleSelectItem}
                selectOnPointerUp={dragSelectActive}
                testId={testId !== undefined ? `${testId}-menu` : undefined}
              />
            </MeasuredView>
          </Box>
        </PortalPrimitive>
      ) : null}
    </Box>
  );
}
