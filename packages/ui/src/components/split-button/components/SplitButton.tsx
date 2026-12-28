import { useCallback, useEffect, useId, useMemo, useRef } from "react";

import { useMvcController, isBrowserShortcut } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useHaptics, usePresence, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useLiveAnnouncer,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { ColorSpaceController, TonalFillResolver } from "@voloux/ui/tokens";

import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useOpeningPress } from "../../../hooks/use-opening-press/index.js";
import {
  AnchoredPanel,
  ButtonFillResolver,
  ComponentTokenOverrideResolver,
  ControlLabelStyleResolver,
  DomInteractionController,
  IconSlot,
  PaintStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { ButtonGroupItemStyleResolver } from "../../button-group/index.js";
import { ButtonMetricsStyleResolver, ButtonTextStyleResolver } from "../../button/index.js";
import { SplitButtonController } from "../controllers/split_button_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SplitButtonFocusTarget } from "../types/split_button_focus_target.js";
import type { SplitButtonKeyEvent } from "../types/split_button_key_event.js";
import type { SplitButtonProps } from "../types/split_button_props.js";
import type { SplitButtonState } from "../types/split_button_state.js";

export function SplitButton(props: SplitButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const { announce } = useLiveAnnouncer();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  const menuId = useId();
  const containerRef = useRef<unknown>(null);
  const triggerRef = useRef<unknown>(null);
  const itemNodesRef = useRef<Map<string, unknown>>(new Map());
  const pendingItemFocusRef = useRef<"first" | "last" | null>(null);
  const keyboardToggleRef = useRef(false);
  const openingPress = useOpeningPress();

  const tone = props.tone ?? "brand";
  const emphasis = props.emphasis ?? config.defaults.button.emphasis;
  const size = props.size ?? "md";
  const isDisabled = props.disabled === true;
  const isAccessibleDisabled = props.accessibleDisabled === true;
  const isLoading = props.loading === true;
  const isEffectivelyDisabled = isDisabled || isLoading;

  const prevLoadingRef = useRef(isLoading);
  useEffect(() => {
    if (!prevLoadingRef.current && isLoading) {
      announce(messages.loading, "polite");
    }
    prevLoadingRef.current = isLoading;
  }, [announce, isLoading, messages.loading]);

  const [state, controller] = useMvcController<SplitButtonState, SplitButtonController>(
    () => new SplitButtonController(isDisabled, isLoading),
    (instance) => {
      instance.syncExternal(isDisabled, isLoading);
    },
  );

  const {
    menuOpen,
    activeIndex,
    primaryHovered,
    primaryPressed,
    primaryFocused,
    triggerHovered,
    triggerPressed,
    triggerFocused,
    pressedItemId,
  } = state;

  const metrics = useMemo(
    () =>
      ButtonMetricsStyleResolver.resolve({ tokens, size, baseSize: config.typography.baseSize }),
    [tokens, size, config.typography.baseSize],
  );
  const textStyle = useMemo(
    () => ButtonTextStyleResolver.resolve({ config, baseLetterSpacingEm: metrics.letterSpacing }),
    [config, metrics.letterSpacing],
  );
  // Loading and accessibleDisabled keep both segments focusable (aria-disabled).
  const nativeDisabled = isDisabled && !isAccessibleDisabled;
  const loadingAriaDisabled = isEffectivelyDisabled && !nativeDisabled ? true : undefined;
  const primaryMotion = usePressMotion({
    pressed: primaryPressed,
    hovered: primaryHovered,
    disabled: isEffectivelyDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });
  const triggerMotion = usePressMotion({
    pressed: triggerPressed,
    hovered: triggerHovered,
    disabled: isEffectivelyDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const closeMenu = useCallback((): void => {
    controller.closeMenu();
  }, [controller]);

  const menuPresence = usePresence(menuOpen, { exitDurationMs: 140 });

  useOutsidePress(containerRef, closeMenu, menuOpen);

  const menuPosition = useAnchoredPanel({
    anchorRef: containerRef,
    open: menuOpen,
    inert: menuPresence.phase === "exiting",
    align: "end",
    offset: tokens.spacing["1.5"] ?? 6,
    zIndex: config.layout.zIndex.dropdown,
  });

  const { onPress, onSelectMenuItem, menuItems } = props;

  const handlePrimaryPress = useCallback((): void => {
    if (controller.isBlocked()) {
      return;
    }
    haptics.trigger("impactLight");
    if (onPress !== undefined) {
      onPress();
    }
  }, [controller, haptics, onPress]);

  const handleToggleMenu = useCallback((): void => {
    if (openingPress.consumeClick() || controller.isBlocked()) {
      return;
    }
    haptics.trigger("selection");
    // Opening with Enter/Space moves focus into the menu (APG menu button pattern).
    if (keyboardToggleRef.current && !menuOpen) {
      pendingItemFocusRef.current = "first";
    }
    keyboardToggleRef.current = false;
    controller.toggleMenu();
  }, [controller, haptics, menuOpen, openingPress]);

  const handleSelectItem = useCallback(
    (itemId: string, itemDisabled: boolean | undefined): void => {
      if (itemDisabled === true) {
        return;
      }
      haptics.trigger("selection");
      // The focused item is about to unmount; hand focus back to the trigger.
      controller.closeMenu(triggerRef.current);
      if (onSelectMenuItem !== undefined) {
        onSelectMenuItem(itemId);
      }
    },
    [haptics, controller, onSelectMenuItem],
  );

  const focusMenuItem = useCallback(
    (target: SplitButtonFocusTarget, fromIndex: number): void => {
      const next = SplitButtonController.resolveTargetItem(menuItems, target, fromIndex);
      if (next !== null) {
        controller.setActiveIndex(next.index);
        DomInteractionController.focusDomElement(itemNodesRef.current.get(next.id));
      }
    },
    [menuItems, controller],
  );

  useEffect(() => {
    const pending = pendingItemFocusRef.current;
    if (!menuOpen || !menuPresence.isMounted || pending === null) {
      return;
    }
    pendingItemFocusRef.current = null;
    focusMenuItem(pending, -1);
  }, [menuOpen, menuPresence.isMounted, focusMenuItem]);

  const handleTriggerKeyDown = useCallback(
    (event: SplitButtonKeyEvent): void => {
      if (controller.isBlocked() || isBrowserShortcut(event)) {
        return;
      }
      // Enter/Space are left to the pressable's own activation: handling them here as
      // well made one keystroke both pick a menu item and fire the segment's onPress.
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const target = event.key === "ArrowDown" ? "first" : "last";
        if (menuOpen) {
          focusMenuItem(target, -1);
        } else {
          pendingItemFocusRef.current = target;
          controller.openMenu();
        }
        return;
      }
      if (event.key === "Escape" && menuOpen) {
        event.preventDefault();
        controller.closeMenu(triggerRef.current);
      }
    },
    [controller, menuOpen, focusMenuItem],
  );

  const handleMenuTriggerKeyDown = useCallback(
    (event: SplitButtonKeyEvent): void => {
      keyboardToggleRef.current = event.key === "Enter" || event.key === " ";
      handleTriggerKeyDown(event);
    },
    [handleTriggerKeyDown],
  );

  const handleItemKeyDown = useCallback(
    (event: SplitButtonKeyEvent, index: number): void => {
      if (isBrowserShortcut(event)) {
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        focusMenuItem("next", index);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        focusMenuItem("previous", index);
      } else if (event.key === "Home") {
        event.preventDefault();
        focusMenuItem("first", -1);
      } else if (event.key === "End") {
        event.preventDefault();
        focusMenuItem("last", -1);
      } else if (event.key === "Escape") {
        event.preventDefault();
        controller.closeMenu(triggerRef.current);
      } else if (event.key === "Tab") {
        controller.closeMenu();
      }
    },
    [focusMenuItem, controller],
  );

  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      ...ControlLabelStyleResolver.CONTROL,
    };
    return { ...base, ...given.outer };
  }, [given.outer]);

  const surfaceState = controller.resolveSurfaceState();
  const configuredFill = ButtonFillResolver.resolve({
    tokens,
    schemeTokens,
    emphasis,
    tone,
    hasExplicitTone: props.tone !== undefined,
    state: "rest",
  });
  const solidInk = given.paint.color ?? configuredFill.color ?? schemeTokens.ramps[tone].onSolid;
  const separatorStyle = ButtonGroupItemStyleResolver.resolveSeparator({
    tokens,
    schemeTokens,
    emphasis,
    tone,
    fill: configuredFill,
  });

  // Each half rounds its own outer corners instead of being clipped by the frame, which would cut
  // off the focus ring as well.
  const outerRadius =
    typeof given.paint.borderRadius === "number" ? given.paint.borderRadius : metrics.radius;
  const innerRadius = Math.max(0, outerRadius - config.surface.border.width);

  const hoverOverlay =
    emphasis === "solid"
      ? ColorSpaceController.formatWithAlpha(ColorSpaceController.parseToOklch(solidInk), 0.1)
      : TonalFillResolver.resolve(schemeTokens);
  const pressOverlay =
    emphasis === "solid"
      ? ColorSpaceController.formatWithAlpha(ColorSpaceController.parseToOklch(solidInk), 0.18)
      : TonalFillResolver.resolve(schemeTokens, "medium");

  let primaryBackground = "transparent";
  if (primaryPressed) {
    primaryBackground = pressOverlay;
  } else if (primaryHovered || primaryFocused) {
    primaryBackground = hoverOverlay;
  }

  let triggerBackground = "transparent";
  if (triggerPressed) {
    triggerBackground = pressOverlay;
  } else if (triggerHovered || triggerFocused) {
    triggerBackground = hoverOverlay;
  }

  let menuAnimation: string | undefined;
  if (!reducedMotion) {
    menuAnimation =
      menuPresence.phase === "exiting"
        ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) both"
        : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both";
  }

  return (
    <Box id={props.id} ref={containerRef} style={wrapperStyle} testId={props.testId}>
      <SurfaceFrame
        distinct
        emitContentVars={false}
        emphasis={emphasis}
        radius={metrics.radius}
        state={surfaceState}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "stretch",
          ...ControlLabelStyleResolver.WRAPPER,
          height: metrics.height,
          boxSizing: "border-box",
          ...configuredFill,
          ...given.paint,
        }}
        suppressTransform
        tier="raised"
        tone={tone}
      >
        <PressablePrimitive
          accessibleDisabled={isDisabled && isAccessibleDisabled}
          ariaBusy={isLoading ? true : undefined}
          ariaDisabled={loadingAriaDisabled}
          disabled={nativeDisabled}
          onBlur={() => {
            controller.handlePrimaryBlur();
          }}
          onFocus={() => {
            controller.handlePrimaryFocus(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            controller.handlePrimaryHoverIn();
          }}
          onHoverOut={() => {
            controller.handlePrimaryHoverOut();
          }}
          onKeyDown={handleTriggerKeyDown}
          onPress={handlePrimaryPress}
          onPressIn={() => {
            controller.handlePrimaryPressIn();
          }}
          onPressOut={() => {
            controller.handlePrimaryPressOut();
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            ...ControlLabelStyleResolver.WRAPPER,
            gap: metrics.gap,
            position: "relative",
            zIndex: primaryFocused ? 1 : 0,
            minHeight: "100%",
            paddingInline: metrics.paddingInline,
            borderWidth: 0,
            borderStartStartRadius: innerRadius,
            borderEndStartRadius: innerRadius,
            backgroundColor: primaryBackground,
            boxShadow: primaryFocused ? focusRingShadow : undefined,
            color: "inherit",
            outline: "none",
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: metrics.fontSize,
            lineHeight: `${String(metrics.lineHeight)}px`,
            fontWeight: textStyle.fontWeight,
            textTransform: textStyle.textTransform,
            letterSpacing: textStyle.letterSpacing,
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          suppressDefaultFocusRing
          testId={props.testId !== undefined ? `${props.testId}-primary` : undefined}
          type="button"
        >
          <TextPrimitive
            as="span"
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              ...ControlLabelStyleResolver.WRAPPER,
              gap: metrics.gap,
              opacity: primaryMotion.opacity,
              transform: `scale(${String(primaryMotion.scale)})`,
              transition: reducedMotion
                ? undefined
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
          >
            <TextPrimitive
              as="span"
              numberOfLines={1}
              style={{
                fontSize: metrics.fontSize,
                lineHeight: `${String(metrics.lineHeight)}px`,
                visibility: isLoading ? "hidden" : "visible",
              }}
            >
              {props.label}
            </TextPrimitive>
            {isLoading ? (
              <TextPrimitive
                as="span"
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
                  }}
                >
                  <Icon name="arrow-clockwise" size={metrics.iconSize} />
                </TextPrimitive>
              </TextPrimitive>
            ) : null}
          </TextPrimitive>
        </PressablePrimitive>
        <Box ariaHidden style={{ flexShrink: 0, alignSelf: "stretch", ...separatorStyle }} />
        <PressablePrimitive
          accessibleDisabled={isDisabled && isAccessibleDisabled}
          ariaControls={menuPresence.isMounted ? menuId : undefined}
          ariaDisabled={loadingAriaDisabled}
          ariaExpanded={menuOpen}
          ariaHasPopup="menu"
          ariaLabel={props.menuAriaLabel ?? messages.moreActions}
          disabled={nativeDisabled}
          onBlur={() => {
            controller.handleTriggerBlur();
          }}
          onFocus={() => {
            controller.handleTriggerFocus(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            controller.handleTriggerHoverIn();
          }}
          onHoverOut={() => {
            controller.handleTriggerHoverOut();
          }}
          onKeyDown={handleMenuTriggerKeyDown}
          onPress={handleToggleMenu}
          onPressIn={() => {
            keyboardToggleRef.current = false;
            controller.handleTriggerPressIn();
            if (config.interaction.menuOpenOnPointerDown && !controller.isBlocked() && !menuOpen) {
              openingPress.begin({ pointer: {}, triggerNode: triggerRef.current });
              haptics.trigger("selection");
              controller.openMenu();
            }
          }}
          onPressOut={() => {
            controller.handleTriggerPressOut();
          }}
          ref={triggerRef}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            position: "relative",
            zIndex: triggerFocused ? 1 : 0,
            minHeight: "100%",
            paddingInline: Math.max(8, Math.round(metrics.paddingInline * 0.65)),
            borderWidth: 0,
            borderStartEndRadius: innerRadius,
            borderEndEndRadius: innerRadius,
            backgroundColor: triggerBackground,
            boxShadow: triggerFocused ? focusRingShadow : undefined,
            color: "inherit",
            outline: "none",
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          suppressDefaultFocusRing
          testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
          type="button"
        >
          <TextPrimitive
            as="span"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: triggerMotion.opacity,
              transform: `rotate(${menuOpen ? "180deg" : "0deg"}) scale(${String(triggerMotion.scale)})`,
              transition: reducedMotion
                ? undefined
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
          >
            <Icon name="chevron-down" size={metrics.iconSize} />
          </TextPrimitive>
        </PressablePrimitive>
      </SurfaceFrame>

      {menuPresence.isMounted ? (
        <AnchoredPanel onRequestClose={closeMenu} position={menuPosition}>
          <SurfaceFrame
            emphasis="soft"
            id={menuId}
            padding={tokens.spacing["1"] ?? 4}
            radius={ComponentTokenOverrideResolver.resolveRadius(
              tokens,
              "popoverRadius",
              tokens.radii.md,
            )}
            role="menu"
            style={{
              display: "flex",
              flexDirection: "column",
              minWidth: 180,
              maxHeight: menuPosition.maxHeight,
              overflowY: "auto",
              transformOrigin: menuPosition.transformOrigin,
              animation: menuAnimation,
            }}
            tabIndex={-1}
            testID={props.testId !== undefined ? `${props.testId}-menu` : undefined}
            tier="floating"
            tone="neutral"
          >
            {menuItems.map((item, idx) => {
              const isItemActive = idx === activeIndex;
              const isItemPressed = pressedItemId === item.id;
              const itemTone = item.tone ?? "neutral";
              const itemColor =
                itemTone === "neutral"
                  ? schemeTokens.foreground
                  : schemeTokens.ramps[itemTone].step11;

              let itemBackground = "transparent";
              if (isItemPressed) {
                itemBackground = TonalFillResolver.resolve(schemeTokens, "strong");
              } else if (isItemActive) {
                itemBackground = TonalFillResolver.resolve(schemeTokens, "medium");
              }

              return (
                <PressablePrimitive
                  disabled={item.disabled === true}
                  focusRing="inside"
                  key={item.id}
                  onBlur={() => {
                    controller.handleItemBlur(item.id);
                  }}
                  onFocus={() => {
                    controller.handleItemFocus(idx);
                  }}
                  onHoverIn={() => {
                    controller.handleItemHoverIn(idx, item.disabled);
                  }}
                  onHoverOut={() => {
                    controller.handleItemHoverOut(item.id);
                  }}
                  onKeyDown={(event) => {
                    handleItemKeyDown(event, idx);
                  }}
                  onPress={() => {
                    handleSelectItem(item.id, item.disabled);
                  }}
                  onPressIn={() => {
                    controller.handleItemPressIn(item.id, item.disabled);
                  }}
                  onPressOut={() => {
                    controller.handleItemPressOut(item.id);
                  }}
                  ref={(node: unknown) => {
                    if (node === null) {
                      itemNodesRef.current.delete(item.id);
                    } else {
                      itemNodesRef.current.set(item.id, node);
                    }
                  }}
                  role="menuitem"
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["2"] ?? 8,
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    paddingBlock: tokens.spacing["1.5"] ?? 6,
                    borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
                      tokens,
                      "popoverRadius",
                      tokens.radii.md,
                      tokens.spacing["1"] ?? 4,
                    ),
                    borderWidth: 0,
                    backgroundColor: itemBackground,
                    color: itemColor,
                    opacity: item.disabled === true ? config.interaction.disabledOpacity : 1,
                    textAlign: "start",
                    width: "100%",
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  tabIndex={-1}
                  testId={
                    props.testId !== undefined ? `${props.testId}-item-${item.id}` : undefined
                  }
                  type="button"
                >
                  {item.icon !== undefined ? (
                    <TextPrimitive
                      as="span"
                      style={{ display: "inline-flex", alignItems: "center" }}
                    >
                      <IconSlot icon={item.icon} size="md" />
                    </TextPrimitive>
                  ) : null}
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                    }}
                  >
                    {item.label}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </SurfaceFrame>
        </AnchoredPanel>
      ) : null}
    </Box>
  );
}
