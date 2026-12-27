import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { useHaptics, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  Icon,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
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
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock/index.js";
import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
  PanelContent,
  PanelSizeStyleResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
  literalTextInput,
} from "../../../shared/index.js";
import { ButtonMetricsStyleResolver } from "../../button/index.js";
import { FormFieldContext } from "../../form-field/index.js";
import { TextField } from "../../text-field/index.js";
import { AlertDialogController } from "../controllers/alert_dialog_controller.js";
import { AlertDialogToneIconStyleResolver } from "../styles/alert_dialog_tone_icon_style_resolver.js";

import type { ReactElement } from "react";

import type { DisclosureState } from "@voloux/ui/core";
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

  // Each opening starts anew: whoever closed the dialog the last time, its buttons were removed
  // without hearing that the pointer or the focus has left them.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setTypedPhrase("");
      setPressedAction(null);
      setHoveredAction(null);
      setFocusedAction(null);
    }
  }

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
  }).radius;
  const actionFontWeight = FontWeightStyleResolver.resolve(
    config.typography.weights[config.defaults.button.fontWeight],
  );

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

  const handleCancel = useCallback((): void => {
    controller.requestCancel();
    setOpen(false, "close-button");
  }, [controller, setOpen]);

  const handleEscapeCancel = useCallback((): void => {
    controller.requestCancel();
    setOpen(false, "escape-key");
  }, [controller, setOpen]);

  const triggerConfirmHaptic = useCallback((): void => {
    haptics.trigger("impactMedium");
  }, [haptics]);

  const handleConfirm = useCallback((): void => {
    if (isConfirmBlocked) {
      return;
    }
    controller.requestConfirm(triggerConfirmHaptic);
    if (setOpen(false, "item-press")) {
      // An app may leave the dialog open while it works, and a second press must not confirm again.
      setTypedPhrase("");
    }
  }, [controller, isConfirmBlocked, setOpen, triggerConfirmHaptic]);

  const windowMargin = tokens.spacing["4"] ?? 16;
  const panelPadding = tokens.spacing["6"] ?? 24;
  const { frame: frameStyle, panel: panelStyle } = useMemo(() => {
    const { frame, panel } = PanelSizeStyleResolver.split({
      style: props.style,
      own: {
        width: "100%",
        maxWidth: 440,
        maxHeight: `calc(100dvh - ${String(2 * windowMargin + keyboardHeight)}px)`,
      },
    });
    const base: PrimitiveStyle = {
      width: "100%",
      flexShrink: 1,
      minHeight: 0,
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["4"] ?? 16,
      boxSizing: "border-box",
    };
    return { frame, panel: { ...base, ...panel } };
  }, [keyboardHeight, props.style, tokens.spacing, windowMargin]);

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
    backdropAnimation = SurfaceEffectsResolver.resolveBackdropAnimation({
      backdropBlur: shouldBlurBackdrop,
      isExiting,
      reducedTransparency,
      scheme,
      tokens,
    });
    panelAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-pop var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
  }

  const actionLabelStyle: PrimitiveStyle = {
    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
    fontSize: tokens.typography.sm.fontSize,
    fontWeight: actionFontWeight,
    color: "inherit",
    textAlign: "center",
  };
  // A label tells what will happen, so a long one goes on in another line instead of being cut.
  const actionStyle: PrimitiveStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: tokens.controlHeights.md,
    paddingBlock: tokens.spacing["1"] ?? 4,
    paddingInline: tokens.spacing["4"] ?? 16,
    boxSizing: "border-box",
    ...UiLabelStyleResolver.resolveButton(config),
  };

  const hasDescription = props.description !== undefined || props.consequence !== undefined;

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal + 20}
      onRequestClose={isOpen ? handleCancel : undefined}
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
          padding: windowMargin,
          paddingBlockEnd: windowMargin + keyboardHeight,
          ...backdropBlurStyle,
          animation: backdropAnimation,
          boxSizing: "border-box",
          pointerEvents: presence.exitingProps.style?.pointerEvents,
        }}
        testId={props.testId !== undefined ? `${props.testId}-backdrop` : undefined}
      >
        <SafeAreaPrimitive
          edges={config.layout.safeArea === "none" ? [] : undefined}
          style={PanelSizeStyleResolver.WINDOW}
        >
          <FocusScopePrimitive
            autoFocus
            finalFocusRef={props.finalFocusRef}
            initialFocusRef={safeInitialFocusRef}
            onEscapeKeyDown={isOpen ? handleEscapeCancel : undefined}
            restoreFocus
            style={{ ...PanelSizeStyleResolver.FRAME, maxHeight: "100%", ...frameStyle }}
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
              style={PanelSizeStyleResolver.FRAME}
              testId={props.testId}
            >
              <SurfaceFrame
                emphasis="soft"
                padding={panelPadding}
                radius={ComponentTokenOverrideResolver.parseRadiusToken(
                  config.defaults.tokens.modalRadius,
                  tokens.radii.xl,
                )}
                style={{ animation: panelAnimation, ...panelStyle }}
                tier="overlay"
                tone="neutral"
              >
                <PanelContent
                  ariaLabelledBy={titleId}
                  gap={panelStyle.rowGap ?? panelStyle.gap}
                  hasFooter
                  hasHeader={false}
                  panelStyle={{ padding: panelPadding, ...panelStyle }}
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
                        width: TextScaleResolver.resolveRoom(tokens, 36),
                        height: TextScaleResolver.resolveRoom(tokens, 36),
                        borderRadius: tokens.radii.md,
                        backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", tone),
                        flexShrink: 0,
                      }}
                    >
                      <Icon
                        color={schemeTokens.ramps[tone].step11}
                        name={iconName}
                        size={TextScaleResolver.resolve(tokens, 18)}
                      />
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
                          ...HeadingTextStyleResolver.resolve(config, tokens.typography.lg),
                          fontWeight: FontWeightStyleResolver.resolve(
                            config.typography.weights.semibold,
                          ),
                          color: schemeTokens.foreground,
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
                                  config.typography.fontFamily[config.typography.roles.ui].join(
                                    ", ",
                                  ),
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
                                  config.typography.fontFamily[config.typography.roles.ui].join(
                                    ", ",
                                  ),
                                fontSize: tokens.typography.sm.fontSize,
                                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                                color: schemeTokens.ramps[tone].step11,
                                textWrap: config.typography.textWrapBody,
                              }}
                              testId={
                                props.testId !== undefined
                                  ? `${props.testId}-consequence`
                                  : undefined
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
                      onKeyDown={DomInteractionController.keepEnter}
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
                        {props.confirmInputLabel ??
                          formatMessage(messages.typeToConfirm, { phrase: confirmPhrase })}
                      </TextPrimitive>
                      <FormFieldContext value={undefined}>
                        <TextField
                          {...literalTextInput}
                          enterKeyHint="done"
                          id={confirmInputId}
                          onChange={setTypedPhrase}
                          placeholder={confirmPhrase}
                          ref={confirmInputRef}
                          required
                          testId={
                            props.testId !== undefined ? `${props.testId}-confirm-input` : undefined
                          }
                          value={typedPhrase}
                        />
                      </FormFieldContext>
                    </Box>
                  ) : null}
                </PanelContent>

                <Box
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    flexShrink: 0,
                    flexWrap: "wrap",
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
                      style={actionStyle}
                      tier="raised"
                      tone="neutral"
                    >
                      <TextPrimitive as="span" style={actionLabelStyle}>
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
                      opacity: isConfirmBlocked ? config.interaction.disabledOpacity : 1,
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
                      distinct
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
                      style={actionStyle}
                      tier="raised"
                      tone={tone}
                    >
                      <TextPrimitive as="span" style={actionLabelStyle}>
                        {props.confirmLabel ?? messages.confirm}
                      </TextPrimitive>
                    </SurfaceFrame>
                  </PressablePrimitive>
                </Box>
              </SurfaceFrame>
            </Box>
          </FocusScopePrimitive>
        </SafeAreaPrimitive>
      </Box>
    </PortalPrimitive>
  );
}
