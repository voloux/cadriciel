import { useCallback, useId, useMemo, useState } from "react";

import { MotionView, useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { renderTextSlot } from "../../../utils/render-text-slot.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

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
  const haptics = useTactileFeedback();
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
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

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
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      color: schemeTokens.foreground,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [config.typography.fontFamily, config.typography.roles.ui, schemeTokens.foreground, style]);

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
          outlineStyle: "none",
          backgroundColor: "transparent",
          textAlign: "start",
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
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            fontWeight: resolveFontWeight(config.typography.weights.medium),
            color: schemeTokens.foreground,
            boxShadow: focused ? focusRingShadow : undefined,
          }}
          suppressTransform
          tier="base"
          tone="neutral"
        >
          <Box as="span" style={{ display: "inline-flex", alignItems: "center", flex: 1 }}>
            {renderTextSlot(trigger)}
          </Box>
          <Box
            ariaHidden
            as="span"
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
            <Icon name="chevron-down" size={16} />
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
            // Collapsed-but-mounted content (keepMounted) must leave the tab order too;
            // the delay lets the close animation finish before it disappears.
            visibility: collapsible.isExpanded ? undefined : "hidden",
            transition: animateLayout
              ? `grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), visibility 0s linear ${collapsible.isExpanded ? "0s" : "var(--vx-motion-duration-base)"}`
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
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                color: schemeTokens.foregroundMuted,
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
