import { isValidElement, useCallback, useId, useMemo, useRef, useState } from "react";

import { useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { DropdownMenuPanel } from "./dropdown-menu-panel.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DropdownMenuItem } from "../types/dropdown-menu-item.js";
import type { DropdownMenuProps } from "../types/dropdown-menu-props.js";

const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 100, height: 36 };
const DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 200, height: 220 };

interface TriggerKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

function isInteractiveTrigger(node: unknown): boolean {
  if (!isValidElement(node)) {
    return false;
  }
  return typeof node.type !== "string" || node.type === "button" || node.type === "a";
}

function resolveDropdownOrigin(placement: string, isRtl: boolean): string {
  const vertical = placement.startsWith("top") ? "bottom" : "top";
  const isEnd = placement.endsWith("end");
  let horizontal: "left" | "right";
  if (isRtl) {
    horizontal = isEnd ? "left" : "right";
  } else {
    horizontal = isEnd ? "right" : "left";
  }
  return `${vertical} ${horizontal}`;
}

function getHostDocument(): Document | null | undefined {
  return "document" in globalThis ? globalThis.document : undefined;
}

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
  const haptics = useHaptics(config.interaction.haptics);
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";

  const menuId = useId();
  const containerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const restoreFocusRef = useRef<unknown>(null);
  const outsidePressRefs = useMemo(() => [containerRef, panelRef], []);

  const [uncontrolledOpen, setUncontrolledOpen] = useState<boolean>(defaultOpen === true);
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(DEFAULT_FLOATING_RECT);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const presence = usePresence(isOpen, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";
  const isDisabled = disabled === true;

  const setOpenState = useCallback(
    (nextOpen: boolean): void => {
      if (nextOpen) {
        restoreFocusRef.current = getHostDocument()?.activeElement ?? null;
      }
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      if (onOpenChange !== undefined) {
        onOpenChange(nextOpen);
      }
    },
    [isControlled, onOpenChange],
  );

  const closeMenu = useCallback((): void => {
    setOpenState(false);
  }, [setOpenState]);

  // Closing from inside the menu (Escape, Tab, selection) unmounts the focused item, so hand
  // focus back to whatever opened it. Outside presses keep the focus the user just chose.
  const closeMenuAndRestoreFocus = useCallback((): void => {
    setOpenState(false);
    focusDomElement(restoreFocusRef.current);
  }, [setOpenState]);

  useOutsidePress(outsidePressRefs, closeMenu, isOpen);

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

  const handleToggle = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    haptics.trigger("selection");
    setOpenState(!isOpen);
  }, [isDisabled, haptics, isOpen, setOpenState]);

  const handleTriggerKeyDown = useCallback(
    (event: TriggerKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.key === "Escape" && isOpen) {
        event.preventDefault();
        closeMenu();
        return;
      }
      if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
        event.preventDefault();
        setOpenState(true);
      }
    },
    [isDisabled, isOpen, closeMenu, setOpenState],
  );

  const handleSelectItem = useCallback(
    (item: DropdownMenuItem): void => {
      haptics.trigger("selection");
      if (item.onSelect !== undefined) {
        item.onSelect();
      }
      if (onSelect !== undefined) {
        onSelect(item.id);
      }
      if (item.type !== "checkbox") {
        closeMenuAndRestoreFocus();
      }
    },
    [closeMenuAndRestoreFocus, haptics, onSelect],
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
      position: isInline ? "absolute" : "fixed",
      left: isInline ? floatingPosition.x - anchorRect.x : floatingPosition.x,
      top: isInline ? floatingPosition.y - anchorRect.y : floatingPosition.y,
      zIndex: config.layout.zIndex.dropdown,
      transformOrigin: resolveDropdownOrigin(floatingPosition.placement, isRtl),
      animation,
    };
  }, [
    isInline,
    floatingPosition.x,
    floatingPosition.y,
    floatingPosition.placement,
    anchorRect.x,
    anchorRect.y,
    config.layout.zIndex.dropdown,
    isMotionReduced,
    isExiting,
    isRtl,
  ]);

  return (
    <Box id={id} ref={containerRef} style={containerStyle} testId={testId}>
      <MeasuredView onMeasure={handleAnchorMeasure}>
        {isInteractiveTrigger(trigger) ? (
          <Box
            onClick={handleToggle}
            onKeyDown={handleTriggerKeyDown}
            ref={ref}
            style={{ display: "inline-flex" }}
            testId={testId !== undefined ? `${testId}-trigger` : undefined}
          >
            {trigger}
          </Box>
        ) : (
          <PressablePrimitive
            ariaControls={menuId}
            ariaExpanded={isOpen}
            ariaHasPopup="menu"
            ariaLabel={ariaLabel}
            disabled={isDisabled}
            onKeyDown={handleTriggerKeyDown}
            onPress={handleToggle}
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
          <Box ref={panelRef} style={panelWrapperStyle}>
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <DropdownMenuPanel
                ariaLabel={ariaLabel}
                items={items}
                level={0}
                menuId={menuId}
                onCloseAll={closeMenuAndRestoreFocus}
                onCloseLevel={closeMenuAndRestoreFocus}
                onSelectItem={handleSelectItem}
                testId={testId !== undefined ? `${testId}-menu` : undefined}
              />
            </MeasuredView>
          </Box>
        </PortalPrimitive>
      ) : null}
    </Box>
  );
}
