import { useCallback, useId, useMemo, useState } from "react";

import { MotionView, useCollapsible, useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { renderTextSlot } from "../../../utils/render-text-slot.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { CollapsibleProps } from "../types/collapsible-props.js";

export function Collapsible(props: CollapsibleProps): ReactElement {
  const {
    open: controlledOpen,
    defaultOpen = false,
    onOpenChange,
    keepMounted = false,
    disabled = false,
    trigger,
    children,
    ariaExpanded,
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
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;
  const haptics = useHaptics(config.interaction.haptics);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const generatedId = useId();
  const triggerId =
    id !== undefined ? `${id}-trigger` : `voloux-collapsible-trigger-${generatedId}`;
  const contentId =
    id !== undefined ? `${id}-content` : `voloux-collapsible-content-${generatedId}`;

  const [uncontrolledOpen, setUncontrolledOpen] = useState<boolean>(defaultOpen);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const resolvedAriaExpanded = ariaExpanded ?? isOpen;

  const handleToggle = useCallback((): void => {
    if (disabled) {
      return;
    }
    const nextOpen = !isOpen;
    if (!isControlled) {
      setUncontrolledOpen(nextOpen);
    }
    haptics.trigger("selection");
    if (onOpenChange !== undefined) {
      onOpenChange(nextOpen);
    }
  }, [disabled, isOpen, isControlled, haptics, onOpenChange]);

  const handleHoverIn = useCallback((): void => {
    if (!disabled) {
      setHovered(true);
    }
  }, [disabled]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    setPressed(false);
  }, []);

  const handlePressIn = useCallback((): void => {
    if (!disabled) {
      setPressed(true);
    }
  }, [disabled]);

  const handlePressOut = useCallback((): void => {
    setPressed(false);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(focusModality.shouldShowFocusRing());
  }, [focusModality]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  let surfaceState: SurfaceInteractionState = "rest";
  if (disabled) {
    surfaceState = "disabled";
  } else if (pressed) {
    surfaceState = "press";
  } else if (focused) {
    surfaceState = "focus";
  } else if (hovered) {
    surfaceState = "hover";
  }

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      fontFamily: config.typography.fontFamily.sans.join(", "),
      color: schemeTokens.foreground,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [config.typography.fontFamily.sans, schemeTokens.foreground, style]);

  const collapsible = useCollapsible({
    open: isOpen,
    keepMounted,
    durationMs: animateLayout ? undefined : 0,
  });

  return (
    <Box id={id} ref={ref} style={rootStyle} testId={testId}>
      <PressablePrimitive
        ariaControls={contentId}
        ariaExpanded={resolvedAriaExpanded}
        ariaLabel={ariaLabel}
        disabled={disabled}
        id={triggerId}
        onBlur={handleBlur}
        onFocus={handleFocus}
        onHoverIn={handleHoverIn}
        onHoverOut={handleHoverOut}
        onPress={handleToggle}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={{
          display: "flex",
          width: "100%",
          padding: 0,
          margin: 0,
          borderWidth: 0,
          backgroundColor: "transparent",
          textAlign: "left",
          transform: pressed && !reducedMotion ? "scale(0.992)" : undefined,
          transition: reducedMotion
            ? undefined
            : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
        }}
        testId={testId !== undefined ? `${testId}-trigger` : undefined}
        type="button"
      >
        <SurfaceFrame
          as="span"
          emphasis="ghost"
          radius={tokens.radii.md}
          state={surfaceState}
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingInline: tokens.spacing["3"] ?? 12,
            paddingBlock: tokens.spacing["2.5"] ?? 10,
            gap: tokens.spacing["2"] ?? 8,
            boxSizing: "border-box",
            fontFamily: config.typography.fontFamily.sans.join(", "),
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            fontWeight: resolveFontWeight(config.typography.weights.medium),
            color: schemeTokens.foreground,
          }}
          tier="base"
          tone="neutral"
        >
          <Box style={{ display: "inline-flex", alignItems: "center", flex: 1 }}>
            {renderTextSlot(trigger)}
          </Box>
          <Box
            ariaHidden
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              color: schemeTokens.foregroundMuted,
              flexShrink: 0,
              transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
              transition: reducedMotion
                ? undefined
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
          >
            <StructuralIcon name="chevron-down" size={16} />
          </Box>
        </SurfaceFrame>
      </PressablePrimitive>

      {collapsible.isMounted ? (
        <Box
          ariaHidden={!isOpen}
          ariaLabelledBy={triggerId}
          id={contentId}
          role="region"
          style={{
            display: "grid",
            gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
            opacity: collapsible.isExpanded ? 1 : 0,
            pointerEvents: collapsible.isExpanded ? undefined : "none",
            transition: animateLayout
              ? "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
              : "none",
          }}
          testId={testId !== undefined ? `${testId}-content` : undefined}
        >
          <Box style={{ overflow: "hidden", minHeight: 0 }}>
            <MotionView
              opacity={collapsible.isExpanded ? 1 : 0}
              style={{
                paddingInline: tokens.spacing["3"] ?? 12,
                paddingBottom: tokens.spacing["3"] ?? 12,
                paddingTop: tokens.spacing["1"] ?? 4,
              }}
              tier="micro"
              translateY={!animateLayout || collapsible.isExpanded ? 0 : -4}
            >
              {children}
            </MotionView>
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}
