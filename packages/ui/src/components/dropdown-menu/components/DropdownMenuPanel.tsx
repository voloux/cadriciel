import { useCallback, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, MeasuredView, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  IconSlot,
  UiLabelStyleResolver,
  toIdPart,
} from "../../../shared/index.js";
import { DropdownMenuPanelController } from "../controllers/dropdown_menu_panel_controller.js";
import { useSubmenuPosition } from "../hooks/use_submenu_position.js";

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
    maxHeight,
    needsScroll,
    transformOrigin,
    isExiting,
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

  // The first item when the panel appears, and the next one when the item that has the focus goes.
  const activeItemId = controller.getActiveItem()?.id;
  useEffect(() => {
    controller.focusItem(controller.getState().activeFocusableIndex);
  }, [activeItemId, controller]);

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

  const panelRef = useRef<unknown>(null);
  const openItemRef = useRef<unknown>(null);
  const openItem = items.find((item) => item.id === state.openSubmenuId);
  const submenuItems = openItem?.children;
  const isSubmenuOpen = submenuItems !== undefined && submenuItems.length > 0;
  const submenuPosition = useSubmenuPosition({
    openItemId: isSubmenuOpen ? state.openSubmenuId : null,
    itemRef: openItemRef,
    panelRef,
    inset: panelPadding + config.surface.border.width,
  });

  let menuAnimation: string | undefined;
  if (!isMotionReduced) {
    menuAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  const menu = (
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
        maxHeight,
        overflowY: needsScroll ? "auto" : undefined,
        boxSizing: "border-box",
        transformOrigin,
        animation: menuAnimation,
      }}
      tier="floating"
      tone="neutral"
    >
      <Box
        ariaLabel={ariaLabel ?? messages.moreActions}
        id={menuId}
        onKeyDown={handleKeyDown}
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
                  ...UiLabelStyleResolver.resolveOverline(config),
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
          const isExpanded = hasSubmenu && state.openSubmenuId === item.id;
          const role = DropdownMenuPanelController.resolveMenuItemRole(itemType);
          const isCheckable = itemType === "checkbox" || itemType === "radio";
          const itemColor = isDanger ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground;
          const highlightedBg = isDanger
            ? schemeTokens.ramps.danger.step3
            : TonalFillResolver.resolve(schemeTokens, "medium");

          return (
            <PressablePrimitive
              ariaChecked={isCheckable ? item.checked === true : undefined}
              ariaControls={isExpanded ? `${menuId}-sub-${toIdPart(item.id)}` : undefined}
              ariaExpanded={hasSubmenu ? isExpanded : undefined}
              ariaHasPopup={hasSubmenu ? "menu" : undefined}
              disabled={isItemDisabled}
              focusRing="inside"
              key={item.id}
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
                if (isExpanded) {
                  openItemRef.current = node;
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
                  minWidth: 0,
                  gap: tokens.spacing["2"] ?? 8,
                }}
              >
                {hasCheckable ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      width: TextScaleResolver.resolve(tokens, 16),
                      height: TextScaleResolver.resolve(tokens, 16),
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {itemType === "checkbox" && item.checked === true ? (
                      <Icon color={itemColor} name="check-lg" size="sm" />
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
                    style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}
                  >
                    <IconSlot icon={item.icon} size="md" />
                  </TextPrimitive>
                ) : null}
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.regular),
                    color: itemColor,
                    // Only a label that is wider than the window has to wrap.
                    minWidth: 0,
                    overflowWrap: "anywhere",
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
                  flexShrink: 0,
                  gap: tokens.spacing["1.5"] ?? 6,
                }}
              >
                {item.shortcut !== undefined ? (
                  <TextPrimitive
                    as="span"
                    dir="ltr"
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
                  <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
                    <Icon
                      color={schemeTokens.foregroundMuted}
                      mirrorInRtl
                      name="chevron-right"
                      size="sm"
                    />
                  </TextPrimitive>
                ) : null}
              </TextPrimitive>
            </PressablePrimitive>
          );
        })}
      </Box>
    </SurfaceFrame>
  );

  // The submenu lies beside the scrolling panel, not inside of it, where it would be cut off.
  return (
    <Box
      onPointerMove={handlePointerMove}
      ref={panelRef}
      style={{ position: "relative", display: "flex", flexDirection: "column" }}
    >
      {menu}
      {isSubmenuOpen ? (
        <Box
          key={openItem?.id}
          ref={(node) => {
            controller.setSubmenuNode(node);
          }}
          style={{ ...submenuPosition.style, zIndex: config.layout.zIndex.dropdown + level + 1 }}
        >
          <MeasuredView onMeasure={submenuPosition.onMeasure}>
            <DropdownMenuPanel
              ariaLabel={openItem?.label}
              isExiting={isExiting}
              items={submenuItems}
              level={level + 1}
              maxHeight={submenuPosition.maxHeight}
              menuId={`${menuId}-sub-${toIdPart(String(openItem?.id))}`}
              needsScroll={submenuPosition.needsScroll}
              onCloseAll={onCloseAll}
              onCloseLevel={handleCloseSubmenu}
              onSelectItem={onSelectItem}
              selectOnPointerUp={selectOnPointerUp}
              testId={
                testId !== undefined ? `${testId}-submenu-${String(openItem?.id)}` : undefined
              }
              transformOrigin={submenuPosition.transformOrigin}
            />
          </MeasuredView>
        </Box>
      ) : null}
    </Box>
  );
}
