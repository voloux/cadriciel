import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  createRovingFocusController,
  createTypeaheadController,
  isPointInSafeTriangle,
} from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { computeConcentricRadius } from "@voloux/ui/tokens";

import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { buildFocusableMenuMap } from "../utils/build-focusable-menu-map.js";

import type { ReactElement } from "react";

import type { CartesianPoint } from "@voloux/ui/core";

import type { DropdownMenuItem } from "../types/dropdown-menu-item.js";
import type { DropdownMenuPanelProps } from "../types/dropdown-menu-panel-props.js";

interface MenuPanelKeyEvent {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface MenuPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
}

interface TypeaheadSession {
  readonly controller: ReturnType<typeof createTypeaheadController>;
  readonly labels: readonly string[];
  lastMatchIndex: number;
}

const SUBMENU_OFFSET_X = 180;
const SUBMENU_HALF_HEIGHT = 120;

function resolveMenuItemRole(
  itemType: DropdownMenuItem["type"],
): "menuitem" | "menuitemcheckbox" | "menuitemradio" {
  if (itemType === "checkbox") {
    return "menuitemcheckbox";
  }
  if (itemType === "radio") {
    return "menuitemradio";
  }
  return "menuitem";
}

export function DropdownMenuPanel(props: DropdownMenuPanelProps): ReactElement {
  const { items, menuId, level, ariaLabel, testId, onCloseAll, onCloseLevel, onSelectItem } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";

  const focusMap = useMemo(() => buildFocusableMenuMap(items), [items]);

  const roving = useMemo(
    () =>
      createRovingFocusController({
        count: focusMap.focusableToItemIndex.length,
        orientation: "vertical",
        wrap: true,
        disabledIndices: focusMap.disabledFocusableIndices,
      }),
    [focusMap],
  );

  const [activeFocusableIndex, setActiveFocusableIndex] = useState<number>(() =>
    roving.getActiveIndex(),
  );
  const [openSubmenuId, setOpenSubmenuId] = useState<string | null>(null);
  const menuRef = useRef<unknown>(null);
  const itemRefs = useRef<Map<number, unknown>>(new Map());
  const pointerOriginRef = useRef<CartesianPoint | null>(null);
  const lastPointerRef = useRef<CartesianPoint | null>(null);
  const typeaheadRef = useRef<TypeaheadSession | null>(null);

  const focusItem = useCallback((focusableIdx: number): void => {
    const node = itemRefs.current.get(focusableIdx);
    focusDomElement(node ?? menuRef.current);
  }, []);

  // Menu items own DOM focus (APG menu pattern) so assistive tech announces the active item.
  const initialFocusIndexRef = useRef(activeFocusableIndex);
  useEffect(() => {
    focusItem(initialFocusIndexRef.current);
  }, [focusItem]);

  const handlePointerMove = useCallback((event: MenuPointerEvent): void => {
    lastPointerRef.current = { x: event.clientX, y: event.clientY };
  }, []);

  const handleCloseSubmenu = useCallback((): void => {
    setOpenSubmenuId(null);
    pointerOriginRef.current = null;
    // The submenu held focus and is about to unmount; hand focus back to its parent item.
    focusItem(activeFocusableIndex);
  }, [activeFocusableIndex, focusItem]);

  const activateItem = useCallback(
    (item: DropdownMenuItem): void => {
      if (item.disabled === true) {
        return;
      }
      const hasSubmenu = item.children !== undefined && item.children.length > 0;
      if (hasSubmenu) {
        setOpenSubmenuId(item.id);
        return;
      }
      onSelectItem(item);
    },
    [onSelectItem],
  );

  const handleItemHover = useCallback(
    (item: DropdownMenuItem, focusableIdx: number): void => {
      if (item.disabled === true) {
        return;
      }

      if (
        openSubmenuId !== null &&
        openSubmenuId !== item.id &&
        pointerOriginRef.current !== null &&
        lastPointerRef.current !== null
      ) {
        const origin = pointerOriginRef.current;
        const submenuOffsetX = isRtl ? -SUBMENU_OFFSET_X : SUBMENU_OFFSET_X;
        const vertexB: CartesianPoint = {
          x: origin.x + submenuOffsetX,
          y: origin.y - SUBMENU_HALF_HEIGHT,
        };
        const vertexC: CartesianPoint = {
          x: origin.x + submenuOffsetX,
          y: origin.y + SUBMENU_HALF_HEIGHT,
        };
        if (isPointInSafeTriangle(lastPointerRef.current, origin, vertexB, vertexC)) {
          return;
        }
      }

      const nextIdx = roving.setActiveIndex(focusableIdx);
      setActiveFocusableIndex(nextIdx);
      focusItem(nextIdx);

      const hasSubmenu = item.children !== undefined && item.children.length > 0;
      if (hasSubmenu) {
        setOpenSubmenuId(item.id);
        pointerOriginRef.current = lastPointerRef.current;
      } else {
        setOpenSubmenuId(null);
        pointerOriginRef.current = null;
      }
    },
    [focusItem, isRtl, openSubmenuId, roving],
  );

  const handleKeyDown = useCallback(
    (event: MenuPanelKeyEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseAll();
        return;
      }

      if (event.key === "Tab") {
        // Close without preventing default: focus returns to the opener and Tab continues from it.
        event.stopPropagation();
        onCloseAll();
        return;
      }

      const closeSubmenuKey = isRtl ? "ArrowRight" : "ArrowLeft";
      const openSubmenuKey = isRtl ? "ArrowLeft" : "ArrowRight";

      if (event.key === closeSubmenuKey && level > 0) {
        event.preventDefault();
        event.stopPropagation();
        onCloseLevel();
        return;
      }

      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Home" ||
        event.key === "End" ||
        event.key === "PageUp" ||
        event.key === "PageDown"
      ) {
        event.preventDefault();
        event.stopPropagation();
        const nextIndex = roving.move(event.key);
        setActiveFocusableIndex(nextIndex);
        focusItem(nextIndex);
        return;
      }

      const currentItemIndex = focusMap.focusableToItemIndex[activeFocusableIndex];
      const activeItem = currentItemIndex !== undefined ? items[currentItemIndex] : undefined;

      if (event.key === openSubmenuKey) {
        if (
          activeItem !== undefined &&
          activeItem.disabled !== true &&
          activeItem.children !== undefined &&
          activeItem.children.length > 0
        ) {
          event.preventDefault();
          event.stopPropagation();
          setOpenSubmenuId(activeItem.id);
        }
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        if (activeItem !== undefined) {
          activateItem(activeItem);
        }
        return;
      }

      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.stopPropagation();
        // Keep one controller across keystrokes so the buffer accumulates ("ex" -> "Export");
        // start a new one only when the active item moved by other means or the labels changed.
        let session = typeaheadRef.current;
        if (
          session === null ||
          session.labels !== focusMap.labels ||
          session.lastMatchIndex !== activeFocusableIndex
        ) {
          session = {
            controller: createTypeaheadController({
              items: focusMap.labels,
              activeIndex: activeFocusableIndex,
            }),
            labels: focusMap.labels,
            lastMatchIndex: activeFocusableIndex,
          };
          typeaheadRef.current = session;
        }
        const matched = session.controller.pushChar(event.key, Date.now());
        if (matched >= 0) {
          const nextIdx = roving.setActiveIndex(matched);
          session.lastMatchIndex = nextIdx;
          setActiveFocusableIndex(nextIdx);
          focusItem(nextIdx);
        }
      }
    },
    [
      onCloseAll,
      level,
      onCloseLevel,
      roving,
      focusMap.focusableToItemIndex,
      focusMap.labels,
      activeFocusableIndex,
      items,
      activateItem,
      focusItem,
      isRtl,
    ],
  );

  const handleItemKeyDown = useCallback(
    (event: MenuPanelKeyEvent): void => {
      if (event.key === "Enter" || event.key === " ") {
        // The focused item's own press handler activates it; do not activate a second time here
        // or when the event reaches the menu container.
        event.stopPropagation();
        return;
      }
      handleKeyDown(event);
    },
    [handleKeyDown],
  );

  const panelPadding = tokens.spacing["1.5"] ?? 6;
  const itemRadius = computeConcentricRadius(
    tokens.radii.md,
    panelPadding,
    config.geometry.concentricRadius,
  );
  const hasCheckable = useMemo(
    () => items.some((item) => item.type === "checkbox" || item.type === "radio"),
    [items],
  );

  return (
    <SurfaceFrame
      emphasis="soft"
      padding={panelPadding}
      radius={tokens.radii.md}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["0.5"] ?? 2,
        minWidth: 200,
        boxSizing: "border-box",
      }}
      tier="floating"
      tone="neutral"
    >
      <Box
        ariaLabel={ariaLabel ?? "Menu"}
        id={menuId}
        onKeyDown={handleKeyDown}
        onPointerMove={handlePointerMove}
        ref={menuRef}
        role="menu"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["0.5"] ?? 2,
          outline: "none",
        }}
        tabIndex={-1}
        testId={testId}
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
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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

          const focusableIdx = focusMap.itemIndexToFocusable.get(itemIndex) ?? -1;
          const isHighlighted = focusableIdx >= 0 && focusableIdx === activeFocusableIndex;
          const isItemDisabled = item.disabled === true;
          const isDanger = item.tone === "danger";
          const hasSubmenu = item.children !== undefined && item.children.length > 0;
          const isSubmenuOpen = hasSubmenu && openSubmenuId === item.id;
          const role = resolveMenuItemRole(itemType);
          const isCheckable = itemType === "checkbox" || itemType === "radio";
          const itemColor = isDanger ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground;
          const highlightedBg = isDanger
            ? schemeTokens.ramps.danger.step3
            : schemeTokens.ramps.neutral.step4;

          return (
            <Box
              key={item.id}
              style={{ position: "relative", display: "flex", flexDirection: "column" }}
            >
              <PressablePrimitive
                ariaChecked={isCheckable ? item.checked === true : undefined}
                ariaExpanded={hasSubmenu ? isSubmenuOpen : undefined}
                ariaHasPopup={hasSubmenu ? "menu" : undefined}
                disabled={isItemDisabled}
                onHoverIn={() => {
                  if (focusableIdx >= 0) {
                    handleItemHover(item, focusableIdx);
                  }
                }}
                onKeyDown={handleItemKeyDown}
                onPress={() => {
                  activateItem(item);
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
                role={role}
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
                  {hasCheckable ? (
                    <TextPrimitive
                      as="span"
                      style={{
                        width: 16,
                        height: 16,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {itemType === "checkbox" && item.checked === true ? (
                        <Icon color={itemColor} name="check-lg" size={14} />
                      ) : null}
                      {itemType === "radio" && item.checked === true ? (
                        <Box
                          ariaHidden
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: tokens.radii.full,
                            backgroundColor: itemColor,
                          }}
                        />
                      ) : null}
                    </TextPrimitive>
                  ) : null}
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
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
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

                <TextPrimitive
                  as="span"
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["1.5"] ?? 6,
                  }}
                >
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
                  {hasSubmenu ? (
                    <TextPrimitive
                      as="span"
                      style={{ display: "inline-flex", alignItems: "center" }}
                    >
                      <Icon
                        color={schemeTokens.foregroundMuted}
                        name={isRtl ? "chevron-left" : "chevron-right"}
                        size={14}
                      />
                    </TextPrimitive>
                  ) : null}
                </TextPrimitive>
              </PressablePrimitive>

              {isSubmenuOpen ? (
                <Box
                  style={{
                    position: "absolute",
                    top: -panelPadding,
                    insetInlineStart: "100%",
                    marginInlineStart: panelPadding + 2,
                    zIndex: config.layout.zIndex.dropdown + level + 1,
                    transformOrigin: isRtl ? "top right" : "top left",
                    animation: !isMotionReduced
                      ? "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  }}
                >
                  <DropdownMenuPanel
                    ariaLabel={item.label}
                    items={item.children}
                    level={level + 1}
                    menuId={`${menuId}-sub-${item.id}`}
                    onCloseAll={onCloseAll}
                    onCloseLevel={handleCloseSubmenu}
                    onSelectItem={onSelectItem}
                    testId={testId !== undefined ? `${testId}-submenu-${item.id}` : undefined}
                  />
                </Box>
              ) : null}
            </Box>
          );
        })}
      </Box>
    </SurfaceFrame>
  );
}
