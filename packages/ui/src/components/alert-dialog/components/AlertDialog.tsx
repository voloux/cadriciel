import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  Icon,
  PortalPrimitive,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useKeyboardHeight,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock/index.js";
import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { ButtonMetricsStyleResolver } from "../../button/index.js";
import { AlertDialogController } from "../controllers/alert_dialog_controller.js";
import { AlertDialogToneIconStyleResolver } from "../styles/alert_dialog_tone_icon_style_resolver.js";

import type { ReactElement } from "react";

import type { DisclosureState, OpenChangeReason } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AlertDialogProps } from "../types/alert_dialog_props.js";

export function AlertDialog(props: AlertDialogProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const keyboardHeight = useKeyboardHeight();
  const [pressedAction, setPressedAction] = useState<"cancel" | "confirm" | null>(null);
  const [hoveredAction, setHoveredAction] = useState<"cancel" | "confirm" | null>(null);
  const [focusedAction, setFocusedAction] = useState<"cancel" | "confirm" | null>(null);
  const [typedPhrase, setTypedPhrase] = useState("");
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const tone = props.tone ?? "danger";
  const { onConfirm, onCancel, onOpenChange, confirmPhrase } = props;

  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "AlertDialog",
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange,
  });

  const [, controller] = useMvcController<DisclosureState, AlertDialogController>(
    () => new AlertDialogController(isOpen),
    (instance) => {
      instance.syncOptions({ open: isOpen, onConfirm, onCancel, onOpenChange: undefined });
    },
  );

  const actionRadius = ButtonMetricsStyleResolver.resolve({
    tokens,
    size: "md",
    baseSize: config.typography.baseSize,
    shape: config.defaults.button.shape,
  }).radius;
  const actionFontWeight = FontWeightStyleResolver.resolve(
    config.typography.weights[config.defaults.button.fontWeight],
  );
  const actionTransform =
    config.defaults.button.textTransform !== "none"
      ? config.defaults.button.textTransform
      : config.typography.uiTransform;
  const actionTextTransform = actionTransform === "uppercase" ? "uppercase" : undefined;

  useBodyScrollLock(isOpen);
  const panelRef = useRef<unknown>(null);
  const cancelButtonRef = useRef<unknown>(null);
  const confirmInputRef = useRef<unknown>(null);
  const presence = usePresence(isOpen, { exitDurationMs: 160, elementRef: panelRef });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const descriptionId = useId();
  const confirmInputId = useId();
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      haptics.trigger("impactMedium");
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, haptics]);

  const phraseRequired = confirmPhrase !== undefined && confirmPhrase.length > 0;
  const phraseMatches = !phraseRequired || typedPhrase.trim() === confirmPhrase;
  const isConfirmBlocked =
    props.confirmDisabled === true || props.confirmLoading === true || !phraseMatches;

  const closeWithReason = useCallback(
    (reason: OpenChangeReason): void => {
      if (setOpen(false, reason)) {
        setTypedPhrase("");
      }
    },
    [setOpen],
  );

  const handleCancel = useCallback((): void => {
    controller.requestCancel();
    closeWithReason("close-button");
  }, [closeWithReason, controller]);

  const handleEscapeCancel = useCallback((): void => {
    controller.requestCancel();
    closeWithReason("escape-key");
  }, [closeWithReason, controller]);

  const triggerConfirmHaptic = useCallback((): void => {
    haptics.trigger("impactMedium");
  }, [haptics]);

  const handleConfirm = useCallback((): void => {
    if (isConfirmBlocked) {
      return;
    }
    controller.requestConfirm(triggerConfirmHaptic);
    closeWithReason("item-press");
  }, [closeWithReason, controller, isConfirmBlocked, triggerConfirmHaptic]);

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
    controller.handleBackdropPointerDown();
  }, [controller]);

  const handlePanelPointerDown = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      controller.handlePanelPointerDown();
      event.stopPropagation();
    },
    [controller],
  );

  const shouldBlurBackdrop = props.backdropBlur ?? config.defaults.sheet.backdropBlur;
  const backdropBlurStyle = useMemo(
    () =>
      SurfaceEffectsResolver.resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: shouldBlurBackdrop,
        reducedTransparency,
      }),
    [schemeTokens.scrim, shouldBlurBackdrop, reducedTransparency],
  );

  if (!presence.isMounted) {
    return null;
  }

  const iconName = AlertDialogToneIconStyleResolver.resolve(tone);
  const safeInitialFocusRef =
    props.initialFocusRef ?? (phraseRequired ? confirmInputRef : cancelButtonRef);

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

  const hasDescription = props.description !== undefined || props.consequence !== undefined;

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal + 20}
      onRequestClose={handleCancel}
      visible={presence.isMounted}
    >
      <Box
        dataAttributes={presence.dataAttributes}
        inert={presence.exitingProps.inert}
        onPointerDown={handleBackdropPointerDown}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: config.layout.zIndex.modal + 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: tokens.spacing["4"] ?? 16,
          paddingBlockEnd: (tokens.spacing["4"] ?? 16) + keyboardHeight,
          ...backdropBlurStyle,
          animation: backdropAnimation,
          boxSizing: "border-box",
          pointerEvents: presence.exitingProps.style?.pointerEvents,
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <FocusScopePrimitive
          autoFocus
          finalFocusRef={props.finalFocusRef}
          initialFocusRef={safeInitialFocusRef}
          onEscapeKeyDown={handleEscapeCancel}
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
            ariaDescribedBy={hasDescription ? descriptionId : undefined}
            ariaLabelledBy={titleId}
            ariaModal
            id={props.id}
            onPointerDown={handlePanelPointerDown}
            ref={panelRef}
            role="alertdialog"
            style={{ width: "100%", animation: panelAnimation }}
            testId={props.testId}
          >
            <SurfaceFrame
              emphasis="soft"
              padding={tokens.spacing["6"] ?? 24}
              radius={ComponentTokenOverrideResolver.parseRadiusToken(
                config.defaults.tokens.modalRadius,
                tokens.radii.xl,
              )}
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
                      lineHeight: `${String(tokens.typography.lg.lineHeight)}px`,
                      fontWeight: FontWeightStyleResolver.resolve(
                        config.typography.weights.semibold,
                      ),
                      color: schemeTokens.foreground,
                      textWrap: config.typography.textWrapHeadings,
                    }}
                  >
                    {props.title}
                  </TextPrimitive>
                  {hasDescription ? (
                    <Box
                      id={descriptionId}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: tokens.spacing["1.5"] ?? 6,
                      }}
                    >
                      {props.description !== undefined ? (
                        <TextPrimitive
                          as="p"
                          style={{
                            margin: 0,
                            fontFamily:
                              config.typography.fontFamily[config.typography.roles.ui].join(", "),
                            fontSize: tokens.typography.sm.fontSize,
                            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                            color: schemeTokens.foregroundMuted,
                            textWrap: config.typography.textWrapBody,
                          }}
                        >
                          {props.description}
                        </TextPrimitive>
                      ) : null}
                      {props.consequence !== undefined ? (
                        <TextPrimitive
                          as="p"
                          style={{
                            margin: 0,
                            fontFamily:
                              config.typography.fontFamily[config.typography.roles.ui].join(", "),
                            fontSize: tokens.typography.sm.fontSize,
                            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                            color: schemeTokens.ramps[tone].step11,
                            textWrap: config.typography.textWrapBody,
                          }}
                          testId={
                            props.testId !== undefined ? `${props.testId}-consequence` : undefined
                          }
                        >
                          {props.consequence}
                        </TextPrimitive>
                      ) : null}
                    </Box>
                  ) : null}
                </Box>
              </Box>

              {props.children !== undefined ? (
                <Box style={{ display: "flex", flexDirection: "column" }}>{props.children}</Box>
              ) : null}

              {phraseRequired ? (
                <Box
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["1.5"] ?? 6,
                  }}
                >
                  <TextPrimitive
                    as="label"
                    htmlFor={confirmInputId}
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    {props.confirmInputLabel ?? `Type "${confirmPhrase}" to confirm`}
                  </TextPrimitive>
                  <TextInputPrimitive
                    ariaRequired
                    id={confirmInputId}
                    onChangeText={setTypedPhrase}
                    placeholder={confirmPhrase}
                    ref={confirmInputRef}
                    style={{
                      width: "100%",
                      height: tokens.controlHeights.md,
                      paddingInline: tokens.spacing["3"] ?? 12,
                      borderRadius: tokens.radii.md,
                      borderWidth: 1,
                      borderStyle: "solid",
                      borderColor: schemeTokens.borderStrong,
                      backgroundColor: schemeTokens.surfaceRecessed,
                      color: schemeTokens.foreground,
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      boxSizing: "border-box",
                    }}
                    testId={
                      props.testId !== undefined ? `${props.testId}-confirm-input` : undefined
                    }
                    value={typedPhrase}
                  />
                </Box>
              ) : null}

              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  gap: tokens.spacing["2"] ?? 8,
                  marginBlockStart: tokens.spacing["2"] ?? 8,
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
                  ref={cancelButtonRef}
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
                      {props.cancelLabel ?? messages.cancel}
                    </TextPrimitive>
                  </SurfaceFrame>
                </PressablePrimitive>

                <PressablePrimitive
                  ariaBusy={props.confirmLoading === true ? true : undefined}
                  disabled={isConfirmBlocked}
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
                    opacity: isConfirmBlocked ? 0.5 : 1,
                    transform:
                      pressedAction === "confirm" && !isMotionReduced && !isConfirmBlocked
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
                      if (isConfirmBlocked) {
                        return "disabled";
                      }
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
                      {props.confirmLabel ?? messages.confirm}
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
