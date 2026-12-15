import { useCallback, useId, useMemo, useRef, useState } from "react";

import {
  MotionView,
  useHaptics,
  usePresence,
  usePressMotion,
  useReducedMotion,
} from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveButtonMetrics } from "../../button/styles/resolve-button-metrics.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SplitButtonProps } from "../types/split-button-props.js";

interface SplitButtonKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

export function SplitButton(props: SplitButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const menuId = useId();
  const containerRef = useRef<unknown>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [primaryHovered, setPrimaryHovered] = useState(false);
  const [primaryPressed, setPrimaryPressed] = useState(false);
  const [primaryFocused, setPrimaryFocused] = useState(false);
  const [triggerHovered, setTriggerHovered] = useState(false);
  const [triggerPressed, setTriggerPressed] = useState(false);
  const [triggerFocused, setTriggerFocused] = useState(false);
  const [pressedItemId, setPressedItemId] = useState<string | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);

  const tone = props.tone ?? "brand";
  const emphasis = props.emphasis ?? config.defaults.button.emphasis;
  const size = props.size ?? "md";
  const isDisabled = props.disabled === true;
  const isLoading = props.loading === true;
  const isEffectivelyDisabled = isDisabled || isLoading;

  const metrics = useMemo(
    () => resolveButtonMetrics(tokens, size, config.typography.baseSize),
    [tokens, size, config.typography.baseSize],
  );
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
    setMenuOpen(false);
  }, []);

  const menuPresence = usePresence(menuOpen, { exitDurationMs: 140 });

  useOutsidePress(containerRef, closeMenu, menuOpen);

  const { onPress, onSelectMenuItem, menuItems } = props;

  const handlePrimaryPress = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
    haptics.trigger("impactLight");
    if (onPress !== undefined) {
      onPress();
    }
  }, [isEffectivelyDisabled, haptics, onPress]);

  const handleToggleMenu = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
    haptics.trigger("selection");
    setMenuOpen((prev) => !prev);
  }, [isEffectivelyDisabled, haptics]);

  const handleSelectItem = useCallback(
    (itemId: string, itemDisabled: boolean | undefined): void => {
      if (itemDisabled === true) {
        return;
      }
      haptics.trigger("selection");
      setMenuOpen(false);
      if (onSelectMenuItem !== undefined) {
        onSelectMenuItem(itemId);
      }
    },
    [haptics, onSelectMenuItem],
  );

  const handleTriggerKeyDown = useCallback(
    (event: SplitButtonKeyEvent): void => {
      if (isEffectivelyDisabled) {
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!menuOpen) {
          setMenuOpen(true);
          setActiveIndex(0);
        } else if (menuItems.length > 0) {
          setActiveIndex((prev) => (prev + 1) % menuItems.length);
        }
        return;
      }
      if (event.key === "ArrowUp" && menuOpen && menuItems.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (prev - 1 + menuItems.length) % menuItems.length);
        return;
      }
      if (event.key === "Enter" && menuOpen) {
        event.preventDefault();
        const activeItem = menuItems[activeIndex];
        if (activeItem !== undefined) {
          handleSelectItem(activeItem.id, activeItem.disabled);
        }
        return;
      }
      if (event.key === "Escape" && menuOpen) {
        event.preventDefault();
        setMenuOpen(false);
      }
    },
    [isEffectivelyDisabled, menuOpen, menuItems, activeIndex, handleSelectItem],
  );

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  const dividerColor =
    emphasis === "solid" ? schemeTokens.ramps[tone].onSolid : schemeTokens.borderSubtle;

  let surfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    surfaceState = "disabled";
  } else if (isLoading) {
    surfaceState = "loading";
  } else if (primaryPressed || triggerPressed) {
    surfaceState = "press";
  } else if (primaryFocused || triggerFocused) {
    surfaceState = "focus";
  } else if (primaryHovered || triggerHovered) {
    surfaceState = "hover";
  }

  const hoverOverlay =
    emphasis === "solid"
      ? formatColorWithAlpha(parseColorToOklch(schemeTokens.ramps[tone].onSolid), 0.1)
      : schemeTokens.ramps.neutral.step3;
  const pressOverlay =
    emphasis === "solid"
      ? formatColorWithAlpha(parseColorToOklch(schemeTokens.foreground), 0.12)
      : schemeTokens.ramps.neutral.step4;

  let primaryBackground = "transparent";
  if (primaryPressed) {
    primaryBackground = pressOverlay;
  } else if (primaryHovered) {
    primaryBackground = hoverOverlay;
  }

  let triggerBackground = "transparent";
  if (triggerPressed) {
    triggerBackground = pressOverlay;
  } else if (triggerHovered) {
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
        emphasis={emphasis}
        radius={metrics.radius}
        state={surfaceState}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "stretch",
          height: metrics.height,
          boxSizing: "border-box",
          overflow: "hidden",
        }}
        suppressTransform
        tier="raised"
        tone={tone}
      >
        <PressablePrimitive
          disabled={isEffectivelyDisabled}
          onBlur={() => {
            setPrimaryFocused(false);
            setPrimaryPressed(false);
          }}
          onFocus={() => {
            setPrimaryFocused(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            if (!isEffectivelyDisabled) {
              setPrimaryHovered(true);
            }
          }}
          onHoverOut={() => {
            setPrimaryHovered(false);
            setPrimaryPressed(false);
          }}
          onKeyDown={handleTriggerKeyDown}
          onPress={handlePrimaryPress}
          onPressIn={() => {
            if (!isEffectivelyDisabled) {
              setPrimaryPressed(true);
            }
          }}
          onPressOut={() => {
            setPrimaryPressed(false);
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: metrics.gap,
            minHeight: "100%",
            paddingInline: metrics.paddingInline,
            borderWidth: 0,
            backgroundColor: primaryBackground,
            color: "inherit",
            outline: "none",
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: metrics.fontSize,
            lineHeight: `${metrics.lineHeight}px`,
            fontWeight: resolveFontWeight(config.typography.weights.medium),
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
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: metrics.gap,
              opacity: primaryMotion.opacity,
              transform: `scale(${String(primaryMotion.scale)})`,
              transition: reducedMotion
                ? undefined
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
          >
            {isLoading ? (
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
            ) : null}
            <TextPrimitive
              as="span"
              style={{ fontSize: metrics.fontSize, lineHeight: `${metrics.lineHeight}px` }}
            >
              {props.label}
            </TextPrimitive>
          </TextPrimitive>
        </PressablePrimitive>
        <Box
          ariaHidden
          style={{ width: 1, alignSelf: "stretch", backgroundColor: dividerColor, opacity: 0.25 }}
        />
        <PressablePrimitive
          ariaControls={menuId}
          ariaExpanded={menuOpen}
          ariaHasPopup="menu"
          ariaLabel={props.menuAriaLabel ?? "More options"}
          disabled={isEffectivelyDisabled}
          onBlur={() => {
            setTriggerFocused(false);
            setTriggerPressed(false);
          }}
          onFocus={() => {
            setTriggerFocused(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            if (!isEffectivelyDisabled) {
              setTriggerHovered(true);
            }
          }}
          onHoverOut={() => {
            setTriggerHovered(false);
            setTriggerPressed(false);
          }}
          onKeyDown={handleTriggerKeyDown}
          onPress={handleToggleMenu}
          onPressIn={() => {
            if (!isEffectivelyDisabled) {
              setTriggerPressed(true);
            }
          }}
          onPressOut={() => {
            setTriggerPressed(false);
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100%",
            paddingInline: Math.max(8, Math.round(metrics.paddingInline * 0.65)),
            borderWidth: 0,
            backgroundColor: triggerBackground,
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
        <MotionView
          style={{
            position: "absolute",
            top: "100%",
            insetInlineEnd: 0,
            marginTop: tokens.spacing["1.5"] ?? 6,
            zIndex: config.layout.zIndex.dropdown,
            minWidth: 180,
            transformOrigin: "top right",
            pointerEvents: menuPresence.phase === "exiting" ? "none" : undefined,
            animation: menuAnimation,
          }}
          tier="micro"
        >
          <SurfaceFrame
            emphasis="soft"
            id={menuId}
            padding={tokens.spacing["1"] ?? 4}
            radius={tokens.radii.md}
            role="menu"
            style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["0.5"] ?? 2 }}
            testID={props.testId !== undefined ? `${props.testId}-menu` : undefined}
            tier="floating"
            tone="neutral"
          >
            {menuItems.map((item, idx) => {
              const isItemActive = idx === activeIndex;
              const isItemPressed = pressedItemId === item.id;
              const isItemFocused = focusedItemId === item.id;
              const itemTone = item.tone ?? "neutral";
              const itemColor =
                itemTone === "neutral"
                  ? schemeTokens.foreground
                  : schemeTokens.ramps[itemTone].step11;

              let itemBackground = "transparent";
              if (isItemPressed) {
                itemBackground = schemeTokens.ramps.neutral.step5;
              } else if (isItemActive) {
                itemBackground = schemeTokens.ramps.neutral.step4;
              }

              return (
                <PressablePrimitive
                  disabled={item.disabled === true}
                  key={item.id}
                  onBlur={() => {
                    setFocusedItemId((prev) => (prev === item.id ? null : prev));
                    setPressedItemId((prev) => (prev === item.id ? null : prev));
                  }}
                  onFocus={() => {
                    setActiveIndex(idx);
                    if (shouldShowFocusRing()) {
                      setFocusedItemId(item.id);
                    }
                  }}
                  onHoverIn={() => {
                    if (item.disabled !== true) {
                      setActiveIndex(idx);
                    }
                  }}
                  onHoverOut={() => {
                    setPressedItemId((prev) => (prev === item.id ? null : prev));
                  }}
                  onKeyDown={handleTriggerKeyDown}
                  onPress={() => {
                    handleSelectItem(item.id, item.disabled);
                  }}
                  onPressIn={() => {
                    if (item.disabled !== true) {
                      setPressedItemId(item.id);
                    }
                  }}
                  onPressOut={() => {
                    setPressedItemId((prev) => (prev === item.id ? null : prev));
                  }}
                  role="menuitem"
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["2"] ?? 8,
                    paddingInline: tokens.spacing["2.5"] ?? 10,
                    paddingBlock: tokens.spacing["1.5"] ?? 6,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: itemBackground,
                    boxShadow: isItemFocused ? focusRingShadow : undefined,
                    outline: "none",
                    color: itemColor,
                    opacity: item.disabled === true ? 0.5 : 1,
                    textAlign: "start",
                    width: "100%",
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  suppressDefaultFocusRing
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
                      {item.icon}
                    </TextPrimitive>
                  ) : null}
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    }}
                  >
                    {item.label}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </SurfaceFrame>
        </MotionView>
      ) : null}
    </Box>
  );
}
