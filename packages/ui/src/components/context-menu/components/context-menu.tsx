import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { createRovingFocusController } from "@voloux/core";
import { useHaptics, usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/core";
import type { PrimitiveStyle } from "@voloux/primitives";

import type { ContextMenuItem } from "../types/context-menu-item.js";
import type { ContextMenuProps } from "../types/context-menu-props.js";

interface ContextPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface ContextKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

const LONG_PRESS_DELAY_MS = 500;
const LONG_PRESS_MOVE_THRESHOLD_PX = 8;
const DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 220, height: 240 };

function resolveContextMenuOrigin(placement: string): string {
  const vertical = placement.startsWith("top") ? "bottom" : "top";
  const horizontal = placement.endsWith("end") ? "right" : "left";
  return `${vertical} ${horizontal}`;
}

function focusElementIfPossible(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

export function ContextMenu(props: ContextMenuProps): ReactElement {
  const {
    trigger,
    items,
    open: controlledOpen,
    onOpenChange,
    onSelect,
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
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";

  const menuId = useId();
  const containerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const menuRef = useRef<unknown>(null);
  const outsidePressRefs = useMemo(() => [containerRef, panelRef], []);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressOriginRef = useRef<{ readonly x: number; readonly y: number } | null>(null);

  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [anchorPoint, setAnchorPoint] = useState<{ readonly x: number; readonly y: number }>({
    x: 0,
    y: 0,
  });
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(DEFAULT_FLOATING_RECT);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const presence = usePresence(isOpen, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";
  const isDisabled = disabled === true;

  const actionMeta = useMemo(() => {
    const itemToFocusable = new Map<number, number>();
    const focusableToItem: number[] = [];
    const disabledIndices: number[] = [];

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (item === undefined) {
        continue;
      }
      const itemType = item.type ?? "action";
      if (itemType === "header" || itemType === "separator") {
        continue;
      }
      const focusableIdx = focusableToItem.length;
      itemToFocusable.set(index, focusableIdx);
      focusableToItem.push(index);
      if (item.disabled === true) {
        disabledIndices.push(focusableIdx);
      }
    }

    return { itemToFocusable, focusableToItem, disabledIndices };
  }, [items]);

  const roving = useMemo(
    () =>
      createRovingFocusController({
        count: actionMeta.focusableToItem.length,
        orientation: "vertical",
        wrap: true,
        disabledIndices: actionMeta.disabledIndices,
      }),
    [actionMeta],
  );

  const [activeFocusableIndex, setActiveFocusableIndex] = useState<number>(() =>
    roving.getActiveIndex(),
  );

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

  const closeMenu = useCallback((): void => {
    setOpenState(false);
  }, [setOpenState]);

  useOutsidePress(outsidePressRefs, closeMenu, isOpen);

  const handleFloatingMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0 || rect.height > 0) {
      setFloatingRect(rect);
    }
  }, []);

  const anchorRect = useMemo(
    (): BoundingRect => ({ x: anchorPoint.x, y: anchorPoint.y, width: 0, height: 0 }),
    [anchorPoint.x, anchorPoint.y],
  );

  const floatingPosition = useFloatingPosition({
    open: isOpen,
    anchorRect,
    floatingRect,
    placement: "bottom-start",
    offset: 0,
    padding: 8,
  });

  const clearLongPressTimer = useCallback((): void => {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }, []);

  useEffect(() => clearLongPressTimer, [clearLongPressTimer]);

  useEffect(() => {
    if (isOpen) {
      focusElementIfPossible(menuRef.current);
    }
  }, [isOpen]);

  const openAt = useCallback(
    (x: number, y: number): void => {
      if (isDisabled) {
        return;
      }
      setAnchorPoint({ x, y });
      haptics.trigger("impactMedium");
      setActiveFocusableIndex(roving.move("Home"));
      setOpenState(true);
    },
    [isDisabled, haptics, roving, setOpenState],
  );

  const handleContextMenu = useCallback(
    (event: ContextPointerEvent): void => {
      if (isDisabled) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      openAt(event.clientX, event.clientY);
    },
    [isDisabled, openAt],
  );

  const handlePointerDown = useCallback(
    (event: ContextPointerEvent): void => {
      if (isDisabled) {
        return;
      }
      clearLongPressTimer();
      const startX = event.clientX;
      const startY = event.clientY;
      longPressOriginRef.current = { x: startX, y: startY };
      longPressTimerRef.current = setTimeout(() => {
        longPressTimerRef.current = null;
        longPressOriginRef.current = null;
        openAt(startX, startY);
      }, LONG_PRESS_DELAY_MS);
    },
    [isDisabled, clearLongPressTimer, openAt],
  );

  const handlePointerMove = useCallback(
    (event: ContextPointerEvent): void => {
      const origin = longPressOriginRef.current;
      if (longPressTimerRef.current === null || origin === null) {
        return;
      }
      const dx = event.clientX - origin.x;
      const dy = event.clientY - origin.y;
      if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_THRESHOLD_PX) {
        clearLongPressTimer();
      }
    },
    [clearLongPressTimer],
  );

  const handleSelectItem = useCallback(
    (item: ContextMenuItem): void => {
      if (item.disabled === true) {
        return;
      }
      haptics.trigger("selection");
      if (item.onSelect !== undefined) {
        item.onSelect();
      }
      if (onSelect !== undefined) {
        onSelect(item.id);
      }
      setOpenState(false);
    },
    [haptics, onSelect, setOpenState],
  );

  const handleKeyDown = useCallback(
    (event: ContextKeyEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
        return;
      }

      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        event.preventDefault();
        event.stopPropagation();
        setActiveFocusableIndex(roving.move(event.key));
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        const itemIndex = actionMeta.focusableToItem[activeFocusableIndex];
        const target = itemIndex !== undefined ? items[itemIndex] : undefined;
        if (target !== undefined) {
          handleSelectItem(target);
        }
      }
    },
    [closeMenu, roving, actionMeta.focusableToItem, activeFocusableIndex, items, handleSelectItem],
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

  let menuAnimation: string | undefined;
  if (!isMotionReduced) {
    menuAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  return (
    <Box id={id} ref={containerRef} style={containerStyle} testId={testId}>
      <Box
        onContextMenu={handleContextMenu}
        onPointerCancel={clearLongPressTimer}
        onPointerDown={handlePointerDown}
        onPointerLeave={clearLongPressTimer}
        onPointerMove={handlePointerMove}
        onPointerUp={clearLongPressTimer}
        ref={ref}
        testId={testId !== undefined ? `${testId}-trigger` : undefined}
      >
        {trigger}
      </Box>

      {presence.isMounted ? (
        <PortalPrimitive disabled={portalDisabled ?? true} visible={presence.isMounted}>
          <Box
            style={{
              position: "fixed",
              top: floatingPosition.y,
              left: floatingPosition.x,
              zIndex: config.layout.zIndex.dropdown,
            }}
          >
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <Box
                ref={panelRef}
                style={{
                  transformOrigin: resolveContextMenuOrigin(floatingPosition.placement),
                  animation: menuAnimation,
                }}
              >
                <SurfaceFrame
                  emphasis="soft"
                  padding={tokens.spacing["1.5"] ?? 6}
                  radius={tokens.radii.md}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["0.5"] ?? 2,
                    minWidth: 192,
                    boxSizing: "border-box",
                  }}
                  tier="floating"
                  tone="neutral"
                >
                  <Box
                    ariaLabel={ariaLabel ?? "Context menu"}
                    id={menuId}
                    onKeyDown={handleKeyDown}
                    ref={menuRef}
                    role="menu"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: tokens.spacing["0.5"] ?? 2,
                    }}
                    tabIndex={-1}
                    testId={testId !== undefined ? `${testId}-menu` : undefined}
                  >
                    {items.map((item, itemIndex) => {
                      const itemType = item.type ?? "action";

                      if (itemType === "separator") {
                        return (
                          <Box
                            key={item.id}
                            role="separator"
                            style={{
                              height: 1,
                              backgroundColor: schemeTokens.borderSubtle,
                              marginBlock: tokens.spacing["1"] ?? 4,
                            }}
                          />
                        );
                      }

                      if (itemType === "header") {
                        return (
                          <TextPrimitive
                            as="span"
                            key={item.id}
                            style={{
                              paddingInline: tokens.spacing["2.5"] ?? 10,
                              paddingTop: tokens.spacing["1.5"] ?? 6,
                              paddingBottom: tokens.spacing["0.5"] ?? 2,
                              fontFamily: config.typography.fontFamily.sans.join(", "),
                              fontSize: tokens.typography.xs.fontSize,
                              lineHeight: `${tokens.typography.xs.lineHeight}px`,
                              fontWeight: resolveFontWeight(config.typography.weights.semibold),
                              color: schemeTokens.foregroundMuted,
                              textTransform: "uppercase",
                            }}
                          >
                            {item.label ?? ""}
                          </TextPrimitive>
                        );
                      }

                      const focusableIdx = actionMeta.itemToFocusable.get(itemIndex) ?? -1;
                      const isHighlighted =
                        focusableIdx >= 0 && focusableIdx === activeFocusableIndex;
                      const isItemDisabled = item.disabled === true;
                      const isDanger = item.tone === "danger";
                      const itemColor = isDanger
                        ? schemeTokens.ramps.danger.step11
                        : schemeTokens.foreground;

                      return (
                        <PressablePrimitive
                          disabled={isItemDisabled}
                          key={item.id}
                          onHoverIn={() => {
                            if (focusableIdx >= 0 && !isItemDisabled) {
                              setActiveFocusableIndex(roving.setActiveIndex(focusableIdx));
                            }
                          }}
                          onKeyDown={handleKeyDown}
                          onPress={() => {
                            handleSelectItem(item);
                          }}
                          role="menuitem"
                          style={{
                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: tokens.spacing["2.5"] ?? 10,
                            paddingInline: tokens.spacing["2.5"] ?? 10,
                            paddingBlock: tokens.spacing["1.5"] ?? 6,
                            borderRadius: tokens.radii.sm,
                            borderWidth: 0,
                            backgroundColor: isHighlighted
                              ? schemeTokens.ramps.neutral.step4
                              : "transparent",
                            color: itemColor,
                            opacity: isItemDisabled ? 0.5 : 1,
                            textAlign: "left",
                            width: "100%",
                            boxSizing: "border-box",
                            transition: !isMotionReduced
                              ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                              : undefined,
                          }}
                          tabIndex={isHighlighted ? 0 : -1}
                          testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
                          type="button"
                        >
                          <Box
                            style={{
                              display: "flex",
                              flexDirection: "row",
                              alignItems: "center",
                              gap: tokens.spacing["2"] ?? 8,
                            }}
                          >
                            {item.icon !== undefined ? (
                              <Box
                                ariaHidden
                                style={{ display: "inline-flex", alignItems: "center" }}
                              >
                                {item.icon}
                              </Box>
                            ) : null}
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily: config.typography.fontFamily.sans.join(", "),
                                fontSize: tokens.typography.sm.fontSize,
                                lineHeight: `${tokens.typography.sm.lineHeight}px`,
                                fontWeight: resolveFontWeight(config.typography.weights.regular),
                                color: itemColor,
                                whiteSpace: "nowrap",
                              }}
                            >
                              {item.label ?? item.id}
                            </TextPrimitive>
                          </Box>
                          {item.shortcut !== undefined ? (
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily: config.typography.fontFamily.mono.join(", "),
                                fontSize: tokens.typography.xs.fontSize,
                                lineHeight: `${tokens.typography.xs.lineHeight}px`,
                                color: schemeTokens.foregroundMuted,
                              }}
                            >
                              {item.shortcut}
                            </TextPrimitive>
                          ) : null}
                        </PressablePrimitive>
                      );
                    })}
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
