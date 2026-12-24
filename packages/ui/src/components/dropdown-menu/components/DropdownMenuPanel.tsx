import { useCallback, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
} from "../../../shared/index.js";
import { DropdownMenuPanelController } from "../controllers/dropdown_menu_panel_controller.js";

import type { ReactElement } from "react";

import type { DropdownMenuItem } from "../types/dropdown_menu_item.js";
import type { DropdownMenuPanelKeyEvent } from "../types/dropdown_menu_panel_key_event.js";
import type { DropdownMenuPanelPointerEvent } from "../types/dropdown_menu_panel_pointer_event.js";
import type { DropdownMenuPanelProps } from "../types/dropdown_menu_panel_props.js";
import type { DropdownMenuPanelState } from "../types/dropdown_menu_panel_state.js";

export function DropdownMenuPanel(props: DropdownMenuPanelProps): ReactElement {
  const {
    items,
    menuId,
    level,
    ariaLabel,
    testId,
    selectOnPointerUp,
    onCloseAll,
    onCloseLevel,
    onSelectItem,
  } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const { direction } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";

  const [state, controller] = useMvcController<DropdownMenuPanelState, DropdownMenuPanelController>(
    () => new DropdownMenuPanelController(items),
    (instance) => {
      instance.syncOptions({ items, level, isRtl, onCloseAll, onCloseLevel, onSelectItem });
    },
  );

  const focusMap = controller.getFocusMap();

  const initialFocusIndexRef = useRef(state.activeFocusableIndex);
  useEffect(() => {
    controller.focusItem(initialFocusIndexRef.current);
  }, [controller]);

  const handleMenuRef = useCallback(
    (node: unknown): void => {
      controller.setMenuNode(node);
    },
    [controller],
  );

  const handlePointerMove = useCallback(
    (event: DropdownMenuPanelPointerEvent): void => {
      controller.handlePointerMove(event);
    },
    [controller],
  );

  const handleCloseSubmenu = useCallback((): void => {
    controller.closeSubmenu();
  }, [controller]);

  const activateItem = useCallback(
    (item: DropdownMenuItem): void => {
      controller.activateItem(item);
    },
    [controller],
  );

  const handleItemHover = useCallback(
    (item: DropdownMenuItem, focusableIdx: number): void => {
      controller.handleItemHover(item, focusableIdx);
    },
    [controller],
  );

  const handleKeyDown = useCallback(
    (event: DropdownMenuPanelKeyEvent): void => {
      controller.handleKeyDown(event);
    },
    [controller],
  );

  const handleItemKeyDown = useCallback(
    (event: DropdownMenuPanelKeyEvent): void => {
      controller.handleItemKeyDown(event);
    },
    [controller],
  );

  const panelPadding = tokens.spacing["1.5"] ?? 6;
  const itemRadius = ComponentTokenOverrideResolver.resolveRowRadius(
    tokens,
    "popoverRadius",
    tokens.radii.md,
    panelPadding,
  );
  const hasCheckable = useMemo(
    () => items.some((item) => item.type === "checkbox" || item.type === "radio"),
    [items],
  );

  return (
    <SurfaceFrame
      emphasis="soft"
      padding={panelPadding}
      radius={ComponentTokenOverrideResolver.parseRadiusToken(
        config.defaults.tokens.popoverRadius,
        tokens.radii.md,
      )}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 0,
        minWidth: 200,
        boxSizing: "border-box",
      }}
      tier="floating"
      tone="neutral"
    >
      <Box
        ariaLabel={ariaLabel ?? messages.moreActions}
        id={menuId}
        onKeyDown={handleKeyDown}
        onPointerMove={handlePointerMove}
        ref={handleMenuRef}
        role="menu"
        style={{ display: "flex", flexDirection: "column", gap: 0, outline: "none" }}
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
                  height: BorderStyleResolver.resolveWidth(tokens),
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
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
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
          const isHighlighted = focusableIdx >= 0 && focusableIdx === state.activeFocusableIndex;
          const isItemDisabled = item.disabled === true;
          const isDanger = item.tone === "danger";
          const hasSubmenu = item.children !== undefined && item.children.length > 0;
          const isSubmenuOpen = hasSubmenu && state.openSubmenuId === item.id;
          const role = DropdownMenuPanelController.resolveMenuItemRole(itemType);
          const isCheckable = itemType === "checkbox" || itemType === "radio";
          const itemColor = isDanger ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground;
          const highlightedBg = isDanger
            ? schemeTokens.ramps.danger.step3
            : TonalFillResolver.resolve(schemeTokens, "medium");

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
                focusRing="inside"
                onHoverIn={() => {
                  if (focusableIdx >= 0) {
                    handleItemHover(item, focusableIdx);
                  }
                }}
                onKeyDown={handleItemKeyDown}
                onPress={() => {
                  activateItem(item);
                }}
                onPressOut={
                  selectOnPointerUp === true && !hasSubmenu
                    ? (): void => {
                        activateItem(item);
                      }
                    : undefined
                }
                ref={(node) => {
                  controller.registerItemRef(focusableIdx, node);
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
                  opacity: isItemDisabled ? config.interaction.disabledOpacity : 1,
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
                      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                      fontWeight: FontWeightStyleResolver.resolve(
                        config.typography.weights.regular,
                      ),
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
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                        color: schemeTokens.foregroundMuted,
                      }}
                      translate="no"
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
                  ref={(node) => {
                    controller.setSubmenuNode(node);
                  }}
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
                    selectOnPointerUp={selectOnPointerUp}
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
