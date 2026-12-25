import { isValidElement, useCallback, useId, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, SlotPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  FoldStyleResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
  TextSlot,
} from "../../../shared/index.js";
import { CollapsibleController } from "../controllers/collapsible_controller.js";
import { CollapsibleStyleResolver } from "../styles/collapsible_style_resolver.js";

import type { ReactElement } from "react";

import type { CollapsibleProps } from "../types/collapsible_props.js";
import type { CollapsibleState } from "../types/collapsible_state.js";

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

  const [state, controller] = useMvcController<CollapsibleState, CollapsibleController>(
    () => new CollapsibleController({ open: controlledOpen, defaultOpen, disabled }),
    (ctrl) => {
      ctrl.syncOptions({ open: controlledOpen, defaultOpen, disabled });
    },
  );

  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const resolvedAriaExpanded = ariaExpanded ?? state.open;
  const surfaceState = controller.resolveSurfaceState();
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const handleToggle = useCallback((): void => {
    controller.toggle(onOpenChange, haptics.trigger);
  }, [controller, haptics.trigger, onOpenChange]);

  const handleHoverIn = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const handlePressIn = useCallback((): void => {
    controller.handlePressIn();
  }, [controller]);

  const handlePressOut = useCallback((): void => {
    controller.handlePressOut();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(focusModality.shouldShowFocusRing());
  }, [controller, focusModality]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
  }, [controller]);

  const rootStyle = useMemo(
    () => CollapsibleStyleResolver.resolveRootStyle({ config, schemeTokens, style }),
    [config, schemeTokens, style],
  );

  const collapsible = useCollapsible({
    open: state.open,
    keepMounted,
    durationMs: animateLayout ? undefined : 0,
  });

  // The content only exists while it is open or closing.
  const controlledId = collapsible.isMounted ? contentId : undefined;
  const triggerIsDomElement = isValidElement(trigger) && typeof trigger.type === "string";
  const triggerIsInteractive =
    isValidElement(trigger) &&
    (!triggerIsDomElement || trigger.type === "button" || trigger.type === "a");
  const triggerTestId = testId !== undefined ? `${testId}-trigger` : undefined;
  const triggerSlotProps = triggerIsDomElement
    ? {
        "aria-controls": controlledId,
        "aria-expanded": resolvedAriaExpanded,
        "aria-label": ariaLabel,
        "data-testid": triggerTestId,
        disabled,
        id: triggerId,
        onClick: handleToggle,
      }
    : {
        ariaControls: controlledId,
        ariaExpanded: resolvedAriaExpanded,
        ariaLabel,
        testId: triggerTestId,
        onPress: handleToggle,
        "aria-controls": controlledId,
        "aria-expanded": resolvedAriaExpanded,
        "aria-label": ariaLabel,
        "data-testid": triggerTestId,
        disabled,
        id: triggerId,
        onClick: handleToggle,
      };

  return (
    <Box id={id} ref={ref} style={rootStyle} testId={testId}>
      {triggerIsInteractive ? (
        <SlotPrimitive slotProps={triggerSlotProps}>{trigger}</SlotPrimitive>
      ) : (
        <PressablePrimitive
          ariaControls={controlledId}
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
              fontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
              color: schemeTokens.foreground,
              boxShadow: state.focused ? focusRingShadow : undefined,
            }}
            suppressTransform
            tier="base"
            tone="neutral"
          >
            <Box as="span" style={{ display: "inline-flex", alignItems: "center", flex: 1 }}>
              <TextSlot content={trigger} />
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
                transform: state.open ? "rotate(180deg)" : "rotate(0deg)",
                transition: reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
            >
              <Icon name="chevron-down" size="md" />
            </Box>
          </SurfaceFrame>
        </PressablePrimitive>
      )}

      {collapsible.isMounted ? (
        <Box
          ariaHidden={!state.open}
          ariaLabelledBy={triggerId}
          dataAttributes={collapsible.dataAttributes}
          id={contentId}
          role="region"
          style={{
            display: "grid",
            gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
            opacity: collapsible.isExpanded ? 1 : 0,
            pointerEvents: collapsible.isExpanded ? undefined : "none",
            visibility: collapsible.isExpanded ? undefined : "hidden",
            transition: animateLayout
              ? `grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), visibility 0s linear ${collapsible.isExpanded ? "0s" : "var(--vx-motion-duration-base)"}`
              : "none",
          }}
          testId={testId !== undefined ? `${testId}-content` : undefined}
        >
          <Box style={FoldStyleResolver.resolveInner(collapsible.isSettled)}>
            <MotionView
              opacity={collapsible.isExpanded ? 1 : 0}
              style={{
                paddingInline: tokens.spacing["3"] ?? 12,
                paddingBottom: tokens.spacing["3"] ?? 12,
                paddingTop: tokens.spacing["1"] ?? 4,
                fontFamily,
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
