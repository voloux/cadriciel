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

import { ElectronAdapterContext, useMvcController } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import { useLongPress } from "../../../hooks/use-long-press/index.js";
import { useOpeningPress } from "../../../hooks/use-opening-press/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FontWeightStyleResolver,
  IconSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { defaultContextMenuFloatingRect } from "../constants/default_context_menu_floating_rect.js";
import { ContextMenuController } from "../controllers/context_menu_controller.js";
import { ContextMenuOriginStyleResolver } from "../styles/context_menu_origin_style_resolver.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { BoxPointerEvent, PrimitiveStyle } from "@voloux/ui/primitives";

import type { ContextMenuItem } from "../types/context_menu_item.js";
import type { ContextMenuKeyEvent } from "../types/context_menu_key_event.js";
import type { ContextMenuPointerEvent } from "../types/context_menu_pointer_event.js";
import type { ContextMenuProps } from "../types/context_menu_props.js";
import type { ContextMenuState } from "../types/context_menu_state.js";

export function ContextMenu(props: ContextMenuProps): ReactElement {
  const {
    trigger,
    items,
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
    onSelect,
    disabled,
    useNativeMenu,
    outsidePressMode,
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
  const { direction } = useVolouxContext();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";
  const electronAdapter = useContext(ElectronAdapterContext);

  const menuId = useId();
  const containerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const openingPress = useOpeningPress();
  const [floatingRect, setFloatingRect] = useState<BoundingRect>(defaultContextMenuFloatingRect);
  const isDisabled = disabled === true;

  const [state, controller] = useMvcController<ContextMenuState, ContextMenuController>(
    () => new ContextMenuController(controlledOpen ?? defaultOpen === true),
    (instance) => {
      instance.syncOptions({
        items,
        controlledOpen,
        disabled: isDisabled,
        useNativeMenu: useNativeMenu === true,
        electronAdapter,
        onOpenChange,
        onSelect,
      });
    },
  );

  const isOpen = controlledOpen ?? state.open;
  const presence = usePresence(isOpen, { exitDurationMs: 160, elementRef: panelRef });
  const isExiting = presence.phase === "exiting";
  const actionMeta = controller.getActionMeta();

  const triggerOpenTactile = useCallback((): void => {
    tactile.trigger("impactMedium");
  }, [tactile]);

  const triggerSelectionTactile = useCallback((): void => {
    tactile.trigger("selection");
  }, [tactile]);

  const closeMenu = useCallback((): void => {
    controller.closeMenu();
  }, [controller]);

  useOutsidePress(panelRef, closeMenu, isOpen, { mode: outsidePressMode });

  const handleFloatingMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0 || rect.height > 0) {
      setFloatingRect(rect);
    }
  }, []);

  const anchorRect = useMemo(
    (): BoundingRect => ({ x: state.anchorX, y: state.anchorY, width: 0, height: 0 }),
    [state.anchorX, state.anchorY],
  );

  const floatingPosition = useFloatingPosition({
    open: isOpen,
    anchorRect,
    floatingRect,
    placement: "bottom-start",
    direction,
    offset: 0,
    coversAnchor: true,
  });

  // Runs before the first item takes focus, however the menu was opened.
  useLayoutEffect(() => {
    if (isOpen) {
      controller.rememberFocus(containerRef.current);
    }
  }, [controller, isOpen]);

  const activeItemId = controller.getActiveItem()?.id;
  useEffect(() => {
    if (isOpen) {
      controller.focusActiveItem();
    }
  }, [activeItemId, controller, isOpen]);

  const longPress = useLongPress({
    enabled: !isDisabled,
    touchOnly: true,
    onLongPress: (point) => {
      controller.openAt(
        point.clientX,
        point.clientY,
        true,
        triggerOpenTactile,
        triggerSelectionTactile,
      );
    },
  });

  const {
    onPointerDown: startLongPress,
    onPointerMove: trackLongPress,
    onPointerUp: endLongPress,
  } = longPress.handlers;
  const handleTriggerPointerDown = useCallback(
    (event: BoxPointerEvent): void => {
      if (!controller.handlePressStart(event)) {
        return;
      }
      openingPress.begin({
        pointer: event,
        triggerNode: containerRef.current,
        onDrag: () => {
          controller.handlePressDrag();
        },
        onEnd: () => {
          controller.handlePressEnd();
        },
      });
      startLongPress(event);
    },
    [controller, openingPress, startLongPress],
  );

  const handleTriggerPointerMove = useCallback(
    (event: BoxPointerEvent): void => {
      trackLongPress(event);
      controller.handleSlide(event, panelRef.current);
    },
    [controller, trackLongPress],
  );

  const handleTriggerPointerUp = useCallback(
    (event: BoxPointerEvent): void => {
      endLongPress(event);
      controller.handleSlideEnd(event, panelRef.current, triggerSelectionTactile);
    },
    [controller, endLongPress, triggerSelectionTactile],
  );

  const handleContextMenu = useCallback(
    (event: ContextMenuPointerEvent): void => {
      controller.handleContextMenu(event, triggerOpenTactile, triggerSelectionTactile);
    },
    [controller, triggerOpenTactile, triggerSelectionTactile],
  );

  const handleSelectItem = useCallback(
    (item: ContextMenuItem): void => {
      controller.selectItem(item, triggerSelectionTactile);
    },
    [controller, triggerSelectionTactile],
  );

  const handleKeyDown = useCallback(
    (event: ContextMenuKeyEvent): void => {
      controller.handleKeyDown(event, triggerSelectionTactile);
    },
    [controller, triggerSelectionTactile],
  );

  const handleItemKeyDown = useCallback(
    (event: ContextMenuKeyEvent): void => {
      controller.handleItemKeyDown(event, triggerSelectionTactile);
    },
    [controller, triggerSelectionTactile],
  );

  const handleMenuRef = useCallback(
    (node: unknown): void => {
      controller.setMenuNode(node);
    },
    [controller],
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
  const itemRadius = ComponentTokenOverrideResolver.resolveRowRadius(
    tokens,
    "popoverRadius",
    tokens.radii.md,
    panelPadding,
  );

  return (
    <Box id={id} ref={containerRef} style={containerStyle} testId={testId}>
      <Box
        holdsTouch={isDisabled ? undefined : isOpen}
        onContextMenu={handleContextMenu}
        onPointerCancel={longPress.handlers.onPointerCancel}
        onPointerDown={handleTriggerPointerDown}
        onPointerLeave={longPress.handlers.onPointerLeave}
        onPointerMove={handleTriggerPointerMove}
        onPointerUp={handleTriggerPointerUp}
        ref={ref}
        testId={testId !== undefined ? `${testId}-trigger` : undefined}
      >
        {trigger}
      </Box>

      {presence.isMounted ? (
        <PortalPrimitive
          disabled={portalDisabled ?? false}
          layer={config.layout.zIndex.dropdown}
          onRequestClose={closeMenu}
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
              position: "fixed",
              top: floatingPosition.y,
              left: floatingPosition.x,
              width: "max-content",
              maxWidth: floatingPosition.availableWidth,
              zIndex: config.layout.zIndex.dropdown,
              pointerEvents: presence.exitingProps.style?.pointerEvents,
            }}
          >
            <MeasuredView onMeasure={handleFloatingMeasure}>
              <Box
                onContextMenu={ContextMenuController.keepBrowserMenuClosed}
                onMouseDown={DomInteractionController.keepFocusInside}
                ref={panelRef}
              >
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
                    minWidth: 192,
                    maxHeight: floatingPosition.maxHeight,
                    overflowY: floatingPosition.needsScroll ? "auto" : undefined,
                    boxSizing: "border-box",
                    transformOrigin:
                      floatingPosition.transformOrigin.length > 0
                        ? floatingPosition.transformOrigin
                        : ContextMenuOriginStyleResolver.resolve({
                            placement: floatingPosition.placement,
                            isRtl,
                          }),
                    animation: menuAnimation,
                  }}
                  tier="floating"
                  tone="neutral"
                >
                  <Box
                    ariaLabel={ariaLabel ?? "Context menu"}
                    id={menuId}
                    onKeyDown={handleKeyDown}
                    ref={handleMenuRef}
                    role="menu"
                    style={{ display: "flex", flexDirection: "column", gap: 0, outline: "none" }}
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
                              fontFamily:
                                config.typography.fontFamily[config.typography.roles.ui].join(", "),
                              fontSize: tokens.typography.xs.fontSize,
                              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                              fontWeight: FontWeightStyleResolver.resolve(
                                config.typography.weights.semibold,
                              ),
                              color: schemeTokens.foregroundMuted,
                              ...UiLabelStyleResolver.resolveOverline(config),
                            }}
                          >
                            {item.label ?? ""}
                          </TextPrimitive>
                        );
                      }

                      const focusableIdx = actionMeta.itemToFocusable.get(itemIndex) ?? -1;
                      const isHighlighted =
                        focusableIdx >= 0 && focusableIdx === state.activeFocusableIndex;
                      const isItemDisabled = item.disabled === true;
                      const isDanger = item.tone === "danger";
                      const itemColor = isDanger
                        ? schemeTokens.ramps.danger.step11
                        : schemeTokens.foreground;
                      const highlightedBg = isDanger
                        ? schemeTokens.ramps.danger.step3
                        : TonalFillResolver.resolve(schemeTokens, "medium");

                      return (
                        <Box
                          key={item.id}
                          onPointerDown={() => {
                            controller.handlePressEnd();
                          }}
                          onPointerUp={() => {
                            controller.handleItemPointerUp(item, triggerSelectionTactile);
                          }}
                          style={{ width: "100%" }}
                        >
                          <PressablePrimitive
                            disabled={isItemDisabled}
                            focusRing="inside"
                            onHoverIn={() => {
                              controller.handleItemHoverIn(focusableIdx, isItemDisabled);
                            }}
                            onKeyDown={handleItemKeyDown}
                            onPress={() => {
                              handleSelectItem(item);
                            }}
                            ref={(node) => {
                              controller.registerItemRef(focusableIdx, node);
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
                              {item.icon !== undefined ? (
                                <TextPrimitive
                                  as="span"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    flexShrink: 0,
                                  }}
                                >
                                  <IconSlot icon={item.icon} size="md" />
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
                                  lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                                  fontWeight: FontWeightStyleResolver.resolve(
                                    config.typography.weights.regular,
                                  ),
                                  color: itemColor,
                                  // Only a label that is wider than the window has to wrap.
                                  minWidth: 0,
                                  overflowWrap: "anywhere",
                                }}
                              >
                                {item.label ?? item.id}
                              </TextPrimitive>
                            </TextPrimitive>
                            {item.shortcut !== undefined ? (
                              <TextPrimitive
                                as="span"
                                dir="ltr"
                                style={{
                                  fontFamily: config.typography.fontFamily.mono.join(", "),
                                  fontSize: tokens.typography.xs.fontSize,
                                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                                  color: schemeTokens.foregroundMuted,
                                  flexShrink: 0,
                                }}
                                translate="no"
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
