import { useCallback, useMemo, useRef, useState } from "react";

import {
  MotionView,
  useHaptics,
  usePresence,
  usePressMotion,
  useReducedMotion,
} from "@voloux/ui/motion";
import { Box, PressablePrimitive, SafeAreaPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  InteractiveSurface,
  SurfaceFrame,
  useColorScheme,
  useReducedTransparency,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover.js";
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { renderIconSlot } from "../../../utils/render-icon-slot.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveFabPositionStyle } from "../styles/resolve-fab-position-style.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { FloatingActionButtonAction } from "../types/floating-action-button-action.js";
import type { FloatingActionButtonProps } from "../types/floating-action-button-props.js";

interface FabKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

const FAB_SIZE_PX = 56;
const FAB_ACTION_SIZE_PX = 44;

interface FabSpeedDialItemProps {
  readonly action: FloatingActionButtonAction;
  readonly index: number;
  readonly totalCount: number;
  readonly exiting: boolean;
  readonly durationScale: number;
  readonly reducedMotion: boolean;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: ReturnType<typeof resolveFontWeight>;
  readonly radiusFull: number;
  readonly gap: number;
  readonly paddingInline: number;
  readonly testId: string | undefined;
  readonly onSelect: (action: FloatingActionButtonAction) => void;
}

function FabSpeedDialItem(props: FabSpeedDialItemProps): ReactElement {
  const {
    action,
    index,
    totalCount,
    exiting,
    durationScale,
    reducedMotion,
    fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    radiusFull,
    gap,
    paddingInline,
    testId,
    onSelect,
  } = props;

  const staggerIndex = exiting ? Math.max(0, totalCount - 1 - index) : index;
  const staggerDelay = useStaggerDelay(staggerIndex, {
    stepMs: exiting ? 30 : 45,
    durationScale,
    reducedMotion,
  });

  let itemAnimation: string | undefined;
  if (!reducedMotion) {
    itemAnimation = exiting
      ? "vx-slide-down-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) both"
      : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both";
  }

  return (
    <MotionView
      style={{
        display: "inline-flex",
        pointerEvents: exiting ? "none" : undefined,
        animation: itemAnimation,
        animationDelay: staggerDelay,
      }}
      tier="micro"
    >
      <InteractiveSurface
        accessibilityLabel={action.label}
        accessibilityRole="menuitem"
        disabled={action.disabled}
        emphasis="soft"
        onPress={() => {
          onSelect(action);
        }}
        radius={radiusFull}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          gap,
          minHeight: FAB_ACTION_SIZE_PX,
          paddingInline,
        }}
        testID={testId}
        tier="floating"
        tone={action.tone ?? "neutral"}
      >
        <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
          {renderIconSlot(action.icon, { size: 18 })}
        </TextPrimitive>
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize,
            lineHeight: `${lineHeight}px`,
            fontWeight,
            whiteSpace: "nowrap",
          }}
        >
          {action.label}
        </TextPrimitive>
      </InteractiveSurface>
    </MotionView>
  );
}

export function FloatingActionButton(props: FloatingActionButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const reducedTransparency = useReducedTransparency();
  const haptics = useHaptics(config.interaction.haptics);

  const [dialOpen, setDialOpen] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const position = props.position ?? "bottom-end";
  const tone = props.tone ?? "brand";
  const emphasis = props.emphasis ?? config.defaults.button.emphasis;
  const isDisabled = props.disabled === true;
  const actions = props.actions ?? [];
  const hasActions = actions.length > 0;
  const isDefaultPlusIcon = props.icon === "plus" || props.icon === undefined;
  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const showLabel =
    props.extended === true &&
    props.collapsed !== true &&
    props.label !== undefined &&
    props.label.length > 0;

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const magnetic = useMagneticHover(config.interaction.hover.magnetism, isDisabled, reducedMotion);
  const dialPresence = usePresence(dialOpen && hasActions, { exitDurationMs: 180 });
  const isDialExiting = dialPresence.phase === "exiting";

  // Speed-dial items unmount when the dial closes; focus returns to the button that
  // opened it instead of falling back to <body>.
  const fabNodeRef = useRef<unknown>(null);

  const handleSelectSpeedDialAction = useCallback(
    (action: FloatingActionButtonAction): void => {
      haptics.trigger("selection");
      setDialOpen(false);
      focusDomElement(fabNodeRef.current);
      action.onPress();
    },
    [haptics],
  );

  const { onPress } = props;

  const handlePrimaryPress = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    haptics.trigger("impactMedium");
    if (hasActions) {
      setDialOpen((prev) => !prev);
      return;
    }
    if (onPress !== undefined) {
      onPress();
    }
  }, [isDisabled, haptics, hasActions, onPress]);

  const handleCloseDial = useCallback((): void => {
    setDialOpen(false);
  }, []);

  const handleKeyDown = useCallback(
    (event: FabKeyEvent): void => {
      if (event.key === "Escape" && dialOpen) {
        event.preventDefault();
        setDialOpen(false);
        focusDomElement(fabNodeRef.current);
      }
    },
    [dialOpen],
  );

  const handlePressIn = useCallback((): void => {
    if (!isDisabled) {
      setPressed(true);
    }
  }, [isDisabled]);

  const handlePressOut = useCallback((): void => {
    setPressed(false);
  }, []);

  const handleHoverIn = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    setPressed(false);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(shouldShowFocusRing());
  }, [shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    setPressed(false);
  }, []);

  const offset = tokens.spacing["5"] ?? 20;
  const positionStyle: PrimitiveStyle = useMemo(() => {
    const base = resolveFabPositionStyle(position, offset, config.layout.zIndex.overlay);
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [position, offset, config.layout.zIndex.overlay, props.style]);

  const isTopPosition = position === "top-start" || position === "top-end";
  const isStartPosition = position === "bottom-start" || position === "top-start";

  const alignItems = isStartPosition ? "flex-start" : "flex-end";
  const stackDirection = isTopPosition ? "column" : "column-reverse";

  let fabSurfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    fabSurfaceState = "disabled";
  } else if (pressed) {
    fabSurfaceState = "press";
  } else if (focused) {
    fabSurfaceState = "focus";
  } else if (hovered) {
    fabSurfaceState = "hover";
  }

  let safeAreaEdges: ReadonlyArray<"top" | "bottom"> = [];
  if (config.layout.safeArea !== "none") {
    safeAreaEdges = isTopPosition ? ["top"] : ["bottom"];
  }

  let scrimAnimation: string | undefined;
  if (!reducedMotion) {
    scrimAnimation = isDialExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter) forwards";
  }

  const scrimStyle = resolveBackdropBlurStyle({
    scrim: schemeTokens.scrim,
    backdropBlur: config.defaults.sheet.backdropBlur,
    reducedTransparency,
  });

  return (
    <>
      {dialPresence.isMounted ? (
        <Box
          ariaHidden
          onClick={handleCloseDial}
          style={{
            position: "fixed",
            inset: 0,
            ...scrimStyle,
            zIndex: config.layout.zIndex.overlay - 1,
            pointerEvents: isDialExiting ? "none" : undefined,
            animation: scrimAnimation,
          }}
          testId={props.testId !== undefined ? `${props.testId}-scrim` : undefined}
        />
      ) : null}
      <SafeAreaPrimitive edges={safeAreaEdges} style={positionStyle}>
        <Box
          id={props.id}
          onKeyDown={handleKeyDown}
          style={{
            display: "flex",
            flexDirection: stackDirection,
            alignItems,
            gap: tokens.spacing["3"] ?? 12,
          }}
        >
          <Box
            onPointerLeave={magnetic.onPointerLeave}
            onPointerMove={magnetic.onPointerMove}
            style={{ display: "inline-flex" }}
          >
            <MotionView
              opacity={pressMotion.opacity}
              scale={pressMotion.scale}
              style={{ display: "inline-flex" }}
              tier="micro"
              translateX={magnetic.offsetX}
              translateY={pressMotion.translateY + magnetic.offsetY}
            >
              <PressablePrimitive
                ariaExpanded={hasActions ? dialOpen : undefined}
                ariaHasPopup={hasActions ? "menu" : undefined}
                ariaLabel={props.ariaLabel ?? props.label ?? "Action"}
                disabled={isDisabled}
                onBlur={handleBlur}
                onFocus={handleFocus}
                onHoverIn={handleHoverIn}
                onHoverOut={handleHoverOut}
                onPress={handlePrimaryPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                ref={fabNodeRef}
                style={{
                  display: "inline-flex",
                  padding: 0,
                  margin: 0,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                }}
                suppressDefaultFocusRing
                testId={props.testId}
                type="button"
              >
                <SurfaceFrame
                  as="span"
                  emphasis={emphasis}
                  radius={tokens.radii.full}
                  state={fabSurfaceState}
                  style={{
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: FAB_SIZE_PX,
                    height: FAB_SIZE_PX,
                    paddingInline: showLabel ? (tokens.spacing["5"] ?? 20) : 0,
                    gap: showLabel ? (tokens.spacing["2.5"] ?? 10) : 0,
                    boxSizing: "border-box",
                    transition: reducedMotion
                      ? undefined
                      : "padding var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), gap var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)",
                  }}
                  suppressTransform
                  tier="floating"
                  tone={tone}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform:
                        dialOpen && hasActions && isDefaultPlusIcon
                          ? "rotate(45deg)"
                          : "rotate(0deg)",
                      transition: reducedMotion
                        ? undefined
                        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                    }}
                  >
                    {renderIconSlot(props.icon, { size: 20 })}
                  </TextPrimitive>
                  {showLabel ? (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: uiFontFamily,
                        fontSize: tokens.typography.md.fontSize,
                        lineHeight: `${tokens.typography.md.lineHeight}px`,
                        fontWeight: resolveFontWeight(config.typography.weights.semibold),
                        whiteSpace: "nowrap",
                        animation: reducedMotion
                          ? undefined
                          : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both",
                      }}
                    >
                      {props.label}
                    </TextPrimitive>
                  ) : null}
                </SurfaceFrame>
              </PressablePrimitive>
            </MotionView>
          </Box>

          {dialPresence.isMounted && hasActions ? (
            <Box
              role="menu"
              style={{
                display: "flex",
                flexDirection: stackDirection,
                alignItems,
                gap: tokens.spacing["2"] ?? 8,
              }}
              testId={props.testId !== undefined ? `${props.testId}-actions` : undefined}
            >
              {actions.map((action, index) => (
                <FabSpeedDialItem
                  action={action}
                  durationScale={config.motion.durationScale}
                  exiting={isDialExiting}
                  fontFamily={uiFontFamily}
                  fontSize={tokens.typography.sm.fontSize}
                  fontWeight={resolveFontWeight(config.typography.weights.medium)}
                  gap={tokens.spacing["2"] ?? 8}
                  index={index}
                  key={action.id}
                  lineHeight={tokens.typography.sm.lineHeight}
                  onSelect={handleSelectSpeedDialAction}
                  paddingInline={tokens.spacing["3.5"] ?? 14}
                  radiusFull={tokens.radii.full}
                  reducedMotion={reducedMotion}
                  testId={
                    props.testId !== undefined ? `${props.testId}-action-${action.id}` : undefined
                  }
                  totalCount={actions.length}
                />
              ))}
            </Box>
          ) : null}
        </Box>
      </SafeAreaPrimitive>
    </>
  );
}
