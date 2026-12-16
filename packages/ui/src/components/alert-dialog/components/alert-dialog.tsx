import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  PortalPrimitive,
  PressablePrimitive,
  Icon,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { resolveButtonMetrics } from "../../button/styles/resolve-button-metrics.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BootstrapIconName, PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { AlertDialogProps } from "../types/alert-dialog-props.js";

function resolveToneIcon(tone: SemanticTone): BootstrapIconName {
  if (tone === "danger") {
    return "exclamation-circle";
  }
  if (tone === "warning") {
    return "exclamation-triangle";
  }
  if (tone === "success") {
    return "check-circle";
  }
  return "info-circle";
}

export function AlertDialog(props: AlertDialogProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const [pressedAction, setPressedAction] = useState<"cancel" | "confirm" | null>(null);
  const [hoveredAction, setHoveredAction] = useState<"cancel" | "confirm" | null>(null);
  const [focusedAction, setFocusedAction] = useState<"cancel" | "confirm" | null>(null);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  // The two actions are buttons: follow the brand's button shape, weight and case like <Button>.
  const actionRadius = resolveButtonMetrics(
    tokens,
    "md",
    config.typography.baseSize,
    config.defaults.button.shape,
  ).radius;
  const actionFontWeight = resolveFontWeight(
    config.typography.weights[config.defaults.button.fontWeight],
  );
  const actionTransform =
    config.defaults.button.textTransform !== "none"
      ? config.defaults.button.textTransform
      : config.typography.uiTransform;
  const actionTextTransform = actionTransform === "uppercase" ? "uppercase" : undefined;

  useBodyScrollLock(props.open);
  const presence = usePresence(props.open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();
  const wasOpenRef = useRef(false);
  const pointerDownInsidePanelRef = useRef(false);

  const tone = props.tone ?? "danger";
  const { onConfirm, onCancel, onOpenChange } = props;

  useEffect(() => {
    if (props.open && !wasOpenRef.current) {
      haptics.trigger("impactMedium");
    }
    wasOpenRef.current = props.open;
  }, [props.open, haptics]);

  const handleCancel = useCallback((): void => {
    if (onCancel !== undefined) {
      onCancel();
    }
    if (onOpenChange !== undefined) {
      onOpenChange(false);
    }
  }, [onCancel, onOpenChange]);

  const handleConfirm = useCallback((): void => {
    haptics.trigger("impactMedium");
    if (onConfirm !== undefined) {
      onConfirm();
    }
    if (onOpenChange !== undefined) {
      onOpenChange(false);
    }
  }, [haptics, onConfirm, onOpenChange]);

  const panelStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      width: "100%",
      maxWidth: 440,
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["4"] ?? 16,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

  const handleBackdropPointerDown = useCallback((): void => {
    pointerDownInsidePanelRef.current = false;
  }, []);

  const handlePanelPointerDown = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      pointerDownInsidePanelRef.current = true;
      event.stopPropagation();
    },
    [],
  );

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [schemeTokens.scrim, config.defaults.sheet.backdropBlur, reducedTransparency],
  );

  if (!presence.isMounted) {
    return null;
  }

  const iconName = resolveToneIcon(tone);

  let backdropAnimation: string | undefined;
  let panelAnimation: string | undefined;
  if (!isMotionReduced) {
    backdropAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
    panelAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-pop var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
  }

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal + 20}
      onRequestClose={handleCancel}
      visible={presence.isMounted}
    >
      <Box
        onPointerDown={handleBackdropPointerDown}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: config.layout.zIndex.modal + 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: tokens.spacing["4"] ?? 16,
          ...backdropBlurStyle,
          animation: backdropAnimation,
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={handleCancel}
          restoreFocus
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            maxWidth: 440,
            outline: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-focus-scope` : undefined}
          trapped
        >
          <Box
            ariaDescribedBy={props.description !== undefined ? descriptionId : undefined}
            ariaLabelledBy={titleId}
            ariaModal
            id={props.id}
            onPointerDown={handlePanelPointerDown}
            role="alertdialog"
            style={{ width: "100%", animation: panelAnimation }}
            testId={props.testId}
          >
            <SurfaceFrame
              emphasis="soft"
              padding={tokens.spacing["6"] ?? 24}
              radius={tokens.radii.xl}
              style={panelStyle}
              tier="overlay"
              tone="neutral"
            >
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "flex-start",
                  gap: tokens.spacing["3"] ?? 12,
                }}
              >
                <Box
                  ariaHidden
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 36,
                    height: 36,
                    borderRadius: tokens.radii.md,
                    backgroundColor: schemeTokens.ramps[tone].step3,
                    flexShrink: 0,
                  }}
                >
                  <Icon color={schemeTokens.ramps[tone].step11} name={iconName} size={18} />
                </Box>
                <Box
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["1.5"] ?? 6,
                    flex: 1,
                  }}
                >
                  <TextPrimitive
                    as="h2"
                    id={titleId}
                    style={{
                      margin: 0,
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.lg.fontSize,
                      lineHeight: `${tokens.typography.lg.lineHeight}px`,
                      fontWeight: resolveFontWeight(config.typography.weights.semibold),
                      color: schemeTokens.foreground,
                    }}
                  >
                    {props.title}
                  </TextPrimitive>
                  {props.description !== undefined ? (
                    <TextPrimitive
                      as="p"
                      id={descriptionId}
                      style={{
                        margin: 0,
                        fontFamily:
                          config.typography.fontFamily[config.typography.roles.ui].join(", "),
                        fontSize: tokens.typography.sm.fontSize,
                        lineHeight: `${tokens.typography.sm.lineHeight}px`,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {props.description}
                    </TextPrimitive>
                  ) : null}
                </Box>
              </Box>

              {props.children !== undefined ? (
                <Box style={{ display: "flex", flexDirection: "column" }}>{props.children}</Box>
              ) : null}

              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  gap: tokens.spacing["2"] ?? 8,
                  marginTop: tokens.spacing["2"] ?? 8,
                }}
              >
                <PressablePrimitive
                  onBlur={() => {
                    setFocusedAction((prev) => (prev === "cancel" ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedAction(shouldShowFocusRing() ? "cancel" : null);
                  }}
                  onHoverIn={() => {
                    setHoveredAction("cancel");
                  }}
                  onHoverOut={() => {
                    setHoveredAction((prev) => (prev === "cancel" ? null : prev));
                    setPressedAction((prev) => (prev === "cancel" ? null : prev));
                  }}
                  onPress={handleCancel}
                  onPressIn={() => {
                    setPressedAction("cancel");
                  }}
                  onPressOut={() => {
                    setPressedAction((prev) => (prev === "cancel" ? null : prev));
                  }}
                  style={{
                    padding: 0,
                    margin: 0,
                    borderWidth: 0,
                    borderRadius: actionRadius,
                    backgroundColor: "transparent",
                    outline: "none",
                    transform:
                      pressedAction === "cancel" && !isMotionReduced
                        ? `scale(${String(config.interaction.press.scale)})`
                        : "scale(1)",
                    transition: !isMotionReduced
                      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-cancel` : undefined}
                  type="button"
                >
                  <SurfaceFrame
                    as="span"
                    emphasis="outline"
                    radius={actionRadius}
                    state={(() => {
                      if (pressedAction === "cancel") {
                        return "press";
                      }
                      if (focusedAction === "cancel") {
                        return "focus";
                      }
                      if (hoveredAction === "cancel") {
                        return "hover";
                      }
                      return "rest";
                    })()}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: tokens.controlHeights.md,
                      paddingInline: tokens.spacing["4"] ?? 16,
                      boxSizing: "border-box",
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      fontWeight: actionFontWeight,
                      textTransform: actionTextTransform,
                    }}
                    tier="raised"
                    tone="neutral"
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily:
                          config.typography.fontFamily[config.typography.roles.ui].join(", "),
                        fontSize: tokens.typography.sm.fontSize,
                        fontWeight: actionFontWeight,
                        color: "inherit",
                      }}
                    >
                      {props.cancelLabel ?? "Cancel"}
                    </TextPrimitive>
                  </SurfaceFrame>
                </PressablePrimitive>

                <PressablePrimitive
                  onBlur={() => {
                    setFocusedAction((prev) => (prev === "confirm" ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedAction(shouldShowFocusRing() ? "confirm" : null);
                  }}
                  onHoverIn={() => {
                    setHoveredAction("confirm");
                  }}
                  onHoverOut={() => {
                    setHoveredAction((prev) => (prev === "confirm" ? null : prev));
                    setPressedAction((prev) => (prev === "confirm" ? null : prev));
                  }}
                  onPress={handleConfirm}
                  onPressIn={() => {
                    setPressedAction("confirm");
                  }}
                  onPressOut={() => {
                    setPressedAction((prev) => (prev === "confirm" ? null : prev));
                  }}
                  style={{
                    padding: 0,
                    margin: 0,
                    borderWidth: 0,
                    borderRadius: actionRadius,
                    backgroundColor: "transparent",
                    outline: "none",
                    transform:
                      pressedAction === "confirm" && !isMotionReduced
                        ? `scale(${String(config.interaction.press.scale)})`
                        : "scale(1)",
                    transition: !isMotionReduced
                      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-confirm` : undefined}
                  type="button"
                >
                  <SurfaceFrame
                    as="span"
                    emphasis={config.defaults.button.emphasis}
                    radius={actionRadius}
                    state={(() => {
                      if (pressedAction === "confirm") {
                        return "press";
                      }
                      if (focusedAction === "confirm") {
                        return "focus";
                      }
                      if (hoveredAction === "confirm") {
                        return "hover";
                      }
                      return "rest";
                    })()}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: tokens.controlHeights.md,
                      paddingInline: tokens.spacing["4"] ?? 16,
                      boxSizing: "border-box",
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      fontWeight: actionFontWeight,
                      textTransform: actionTextTransform,
                    }}
                    tier="raised"
                    tone={tone}
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily:
                          config.typography.fontFamily[config.typography.roles.ui].join(", "),
                        fontSize: tokens.typography.sm.fontSize,
                        fontWeight: actionFontWeight,
                        color: "inherit",
                      }}
                    >
                      {props.confirmLabel ?? "Confirm"}
                    </TextPrimitive>
                  </SurfaceFrame>
                </PressablePrimitive>
              </Box>
            </SurfaceFrame>
          </Box>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
