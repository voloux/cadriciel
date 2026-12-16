import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { createRovingFocusController } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { computeConcentricRadius } from "@voloux/ui/tokens";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useLongPress } from "../../../hooks/use-long-press.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ContextMenuItem } from "../types/context-menu-item.js";
import type { ContextMenuProps } from "../types/context-menu-props.js";

interface ContextPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface ContextKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

const DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 220, height: 240 };

function resolveContextMenuOrigin(placement: string, isRtl: boolean): string {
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
  const tactile = useTactileFeedback();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";

  const menuId = useId();
  const containerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const menuRef = useRef<unknown>(null);
  const itemRefs = useRef<Map<number, unknown>>(new Map());
  const restoreFocusRef = useRef<unknown>(null);
  const outsidePressRefs = useMemo(() => [containerRef, panelRef], []);
  const openedByLongPressRef = useRef(false);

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
    openedByLongPressRef.current = false;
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

  // Menu items own DOM focus (APG menu pattern) so assistive tech announces the active item.
  useEffect(() => {
    if (isOpen) {
      focusDomElement(itemRefs.current.get(activeFocusableIndex) ?? menuRef.current);
    }
  }, [isOpen, activeFocusableIndex]);

  // Closing from inside the menu (Escape, Tab, selection) unmounts the focused item, so hand
  // focus back to where it was. Outside presses keep the focus the user just chose.
  const closeMenuAndRestoreFocus = useCallback((): void => {
    closeMenu();
    focusDomElement(restoreFocusRef.current);
  }, [closeMenu]);

  const openAt = useCallback(
    (x: number, y: number, fromLongPress: boolean): void => {
      if (isDisabled) {
        return;
      }
      openedByLongPressRef.current = fromLongPress;
      if (!isOpen) {
        restoreFocusRef.current = getHostDocument()?.activeElement ?? null;
      }
      setAnchorPoint({ x, y });
      if (!fromLongPress) {
        tactile.trigger("impactMedium");
      }
      setActiveFocusableIndex(roving.move("Home"));
      setOpenState(true);
    },
    [isDisabled, isOpen, roving, setOpenState, tactile],
  );

  const longPress = useLongPress({
    enabled: !isDisabled,
    touchOnly: true,
    onLongPress: (point) => {
      openAt(point.clientX, point.clientY, true);
    },
  });

  const handleContextMenu = useCallback(
    (event: ContextPointerEvent): void => {
      if (isDisabled) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      openAt(event.clientX, event.clientY, false);
    },
    [isDisabled, openAt],
  );

  const handleSelectItem = useCallback(
    (item: ContextMenuItem): void => {
      if (item.disabled === true) {
        return;
      }
      openedByLongPressRef.current = false;
      tactile.trigger("selection");
      if (item.onSelect !== undefined) {
        item.onSelect();
      }
      if (onSelect !== undefined) {
        onSelect(item.id);
      }
      setOpenState(false);
      focusDomElement(restoreFocusRef.current);
    },
    [onSelect, setOpenState, tactile],
  );

  const handleKeyDown = useCallback(
    (event: ContextKeyEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenuAndRestoreFocus();
        return;
      }

      if (event.key === "Tab") {
        // Close without preventing default: focus returns to the opener and Tab continues from it.
        event.stopPropagation();
        closeMenuAndRestoreFocus();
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
    [
      closeMenuAndRestoreFocus,
      roving,
      actionMeta.focusableToItem,
      activeFocusableIndex,
      items,
      handleSelectItem,
    ],
  );

  const handleItemKeyDown = useCallback(
    (event: ContextKeyEvent): void => {
      if (event.key === "Enter" || event.key === " ") {
        // The focused item's own press handler selects it; do not select a second time here or
        // when the event reaches the menu container.
        event.stopPropagation();
        return;
      }
      handleKeyDown(event);
    },
    [handleKeyDown],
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

  const panelPadding = tokens.spacing["1.5"] ?? 6;
  const itemRadius = computeConcentricRadius(
    tokens.radii.md,
    panelPadding,
    config.geometry.concentricRadius,
  );

  return (
    <Box id={id} ref={containerRef} style={containerStyle} testId={testId}>
      <Box
        onContextMenu={handleContextMenu}
        onPointerCancel={longPress.handlers.onPointerCancel}
        onPointerDown={longPress.handlers.onPointerDown}
        onPointerLeave={longPress.handlers.onPointerLeave}
        onPointerMove={longPress.handlers.onPointerMove}
        onPointerUp={longPress.handlers.onPointerUp}
        ref={ref}
        testId={testId !== undefined ? `${testId}-trigger` : undefined}
      >
        {trigger}
      </Box>

      {presence.isMounted ? (
        <PortalPrimitive
          disabled={portalDisabled ?? false}
          layer={config.layout.zIndex.dropdown}
          visible={presence.isMounted}
        >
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
                  transformOrigin: resolveContextMenuOrigin(floatingPosition.placement, isRtl),
                  animation: menuAnimation,
                }}
              >
                <SurfaceFrame
                  emphasis="soft"
                  padding={panelPadding}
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
                      outline: "none",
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
                              fontFamily:
                                config.typography.fontFamily[config.typography.roles.ui].join(", "),
                              fontSize: tokens.typography.xs.fontSize,
                              lineHeight: `${tokens.typography.xs.lineHeight}px`,
                              fontWeight: resolveFontWeight(config.typography.weights.semibold),
                              color: schemeTokens.foregroundMuted,
                              textTransform: "uppercase",
                              letterSpacing: "0.06em",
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
                      const highlightedBg = isDanger
                        ? schemeTokens.ramps.danger.step3
                        : schemeTokens.ramps.neutral.step4;

                      return (
                        <Box
                          key={item.id}
                          onPointerEnter={() => {
                            if (focusableIdx >= 0 && !isItemDisabled) {
                              setActiveFocusableIndex(roving.setActiveIndex(focusableIdx));
                              if (openedByLongPressRef.current) {
                                tactile.trigger("selection");
                              }
                            }
                          }}
                          onPointerUp={() => {
                            if (openedByLongPressRef.current && !isItemDisabled) {
                              handleSelectItem(item);
                            }
                          }}
                          style={{ width: "100%" }}
                        >
                          <PressablePrimitive
                            disabled={isItemDisabled}
                            onHoverIn={() => {
                              if (focusableIdx >= 0 && !isItemDisabled) {
                                setActiveFocusableIndex(roving.setActiveIndex(focusableIdx));
                              }
                            }}
                            onKeyDown={handleItemKeyDown}
                            onPress={() => {
                              handleSelectItem(item);
                            }}
                            ref={(node) => {
                              if (focusableIdx < 0) {
                                return;
                              }
                              if (node === null) {
                                itemRefs.current.delete(focusableIdx);
                              } else {
                                itemRefs.current.set(focusableIdx, node);
                              }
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
                              borderRadius: itemRadius,
                              borderWidth: 0,
                              backgroundColor: isHighlighted ? highlightedBg : "transparent",
                              color: itemColor,
                              opacity: isItemDisabled ? 0.5 : 1,
                              textAlign: "start",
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
                            <TextPrimitive
                              as="span"
                              style={{
                                display: "flex",
                                flexDirection: "row",
                                alignItems: "center",
                                gap: tokens.spacing["2"] ?? 8,
                              }}
                            >
                              {item.icon !== undefined ? (
                                <TextPrimitive
                                  as="span"
                                  style={{ display: "inline-flex", alignItems: "center" }}
                                >
                                  {item.icon}
                                </TextPrimitive>
                              ) : null}
                              <TextPrimitive
                                as="span"
                                style={{
                                  fontFamily:
                                    config.typography.fontFamily[config.typography.roles.ui].join(
                                      ", ",
                                    ),
                                  fontSize: tokens.typography.sm.fontSize,
                                  lineHeight: `${tokens.typography.sm.lineHeight}px`,
                                  fontWeight: resolveFontWeight(config.typography.weights.regular),
                                  color: itemColor,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {item.label ?? item.id}
                              </TextPrimitive>
                            </TextPrimitive>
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
                        </Box>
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
