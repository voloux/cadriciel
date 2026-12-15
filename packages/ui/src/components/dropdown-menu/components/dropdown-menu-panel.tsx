import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  createRovingFocusController,
  createTypeaheadController,
  isPointInSafeTriangle,
} from "@voloux/core";
import { useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { buildFocusableMenuMap } from "../utils/build-focusable-menu-map.js";

import type { ReactElement } from "react";

import type { CartesianPoint } from "@voloux/core";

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

function focusElementIfPossible(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

export function DropdownMenuPanel(props: DropdownMenuPanelProps): ReactElement {
  const { items, menuId, level, ariaLabel, testId, onCloseAll, onCloseLevel, onSelectItem } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";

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
  const pointerOriginRef = useRef<CartesianPoint | null>(null);
  const lastPointerRef = useRef<CartesianPoint | null>(null);

  useEffect(() => {
    focusElementIfPossible(menuRef.current);
  }, []);

  const typeahead = useMemo(
    () => createTypeaheadController({ items: focusMap.labels, activeIndex: activeFocusableIndex }),
    [focusMap.labels, activeFocusableIndex],
  );

  const handlePointerMove = useCallback((event: MenuPointerEvent): void => {
    lastPointerRef.current = { x: event.clientX, y: event.clientY };
  }, []);

  const handleCloseSubmenu = useCallback((): void => {
    setOpenSubmenuId(null);
    pointerOriginRef.current = null;
  }, []);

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
        const vertexB: CartesianPoint = {
          x: origin.x + SUBMENU_OFFSET_X,
          y: origin.y - SUBMENU_HALF_HEIGHT,
        };
        const vertexC: CartesianPoint = {
          x: origin.x + SUBMENU_OFFSET_X,
          y: origin.y + SUBMENU_HALF_HEIGHT,
        };
        if (isPointInSafeTriangle(lastPointerRef.current, origin, vertexB, vertexC)) {
          return;
        }
      }

      const nextIdx = roving.setActiveIndex(focusableIdx);
      setActiveFocusableIndex(nextIdx);

      const hasSubmenu = item.children !== undefined && item.children.length > 0;
      if (hasSubmenu) {
        setOpenSubmenuId(item.id);
        pointerOriginRef.current = lastPointerRef.current;
      } else {
        setOpenSubmenuId(null);
        pointerOriginRef.current = null;
      }
    },
    [openSubmenuId, roving],
  );

  const handleKeyDown = useCallback(
    (event: MenuPanelKeyEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseAll();
        return;
      }

      if (event.key === "ArrowLeft" && level > 0) {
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
        return;
      }

      const currentItemIndex = focusMap.focusableToItemIndex[activeFocusableIndex];
      const activeItem = currentItemIndex !== undefined ? items[currentItemIndex] : undefined;

      if (event.key === "ArrowRight") {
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
        const matched = typeahead.pushChar(event.key, Date.now());
        if (matched >= 0) {
          const nextIdx = roving.setActiveIndex(matched);
          setActiveFocusableIndex(nextIdx);
        }
      }
    },
    [
      onCloseAll,
      level,
      onCloseLevel,
      roving,
      focusMap.focusableToItemIndex,
      activeFocusableIndex,
      items,
      activateItem,
      typeahead,
    ],
  );

  return (
    <SurfaceFrame
      emphasis="soft"
      padding={tokens.spacing["1.5"] ?? 6}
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
        ariaLabel={ariaLabel}
        id={menuId}
        onKeyDown={handleKeyDown}
        onPointerMove={handlePointerMove}
        ref={menuRef}
        role="menu"
        style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["0.5"] ?? 2 }}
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

          const focusableIdx = focusMap.itemIndexToFocusable.get(itemIndex) ?? -1;
          const isHighlighted = focusableIdx >= 0 && focusableIdx === activeFocusableIndex;
          const isItemDisabled = item.disabled === true;
          const isDanger = item.tone === "danger";
          const hasSubmenu = item.children !== undefined && item.children.length > 0;
          const isSubmenuOpen = hasSubmenu && openSubmenuId === item.id;
          const role = resolveMenuItemRole(itemType);
          const isCheckable = itemType === "checkbox" || itemType === "radio";
          const itemColor = isDanger ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground;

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
                onKeyDown={handleKeyDown}
                onPress={() => {
                  activateItem(item);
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
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: isHighlighted ? schemeTokens.ramps.neutral.step4 : "transparent",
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
                  {isCheckable ? (
                    <Box
                      ariaHidden
                      style={{
                        width: 14,
                        height: 14,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {item.checked === true ? (
                        <StructuralIcon color={itemColor} name="check" size={14} />
                      ) : null}
                    </Box>
                  ) : null}
                  {item.icon !== undefined ? (
                    <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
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

                <Box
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
                    <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
                      <StructuralIcon
                        color={schemeTokens.foregroundMuted}
                        name="chevron-right"
                        size={14}
                      />
                    </Box>
                  ) : null}
                </Box>
              </PressablePrimitive>

              {isSubmenuOpen ? (
                <Box
                  style={{
                    position: "absolute",
                    top: 0,
                    left: "100%",
                    marginLeft: tokens.spacing["1"] ?? 4,
                    zIndex: config.layout.zIndex.dropdown + level + 1,
                    transformOrigin: "top left",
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
