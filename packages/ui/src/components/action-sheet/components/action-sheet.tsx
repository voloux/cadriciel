import { useCallback, useId, useMemo, useRef, useState } from "react";

import { useHaptics, usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  FocusScopePrimitive,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
} from "@voloux/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock.js";
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { ActionSheetAction } from "../types/action-sheet-action.js";
import type { ActionSheetProps } from "../types/action-sheet-props.js";

interface StaggeredActionRowProps {
  readonly index: number;
  readonly reducedMotion: boolean;
  readonly durationScale: number;
  readonly children: ReactNode;
}

function StaggeredActionRow(props: StaggeredActionRowProps): ReactElement {
  const staggerDelay = useStaggerDelay(props.index, {
    stepMs: 28,
    maxMs: 220,
    durationScale: props.durationScale,
    reducedMotion: props.reducedMotion,
  });

  return (
    <Box
      style={{
        animation: props.reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
        animationDelay: staggerDelay,
        animationFillMode: staggerDelay !== undefined ? "both" : undefined,
      }}
    >
      {props.children}
    </Box>
  );
}

export function ActionSheet(props: ActionSheetProps): ReactElement | null {
  const {
    open,
    onOpenChange,
    title,
    message,
    actions,
    cancelLabel = "Cancel",
    onCancel,
    closeOnBackdropPress = true,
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
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const [pressedId, setPressedId] = useState<string | null>(null);

  useBodyScrollLock(open);
  const presence = usePresence(open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const messageId = useId();
  const pointerDownInsidePanelRef = useRef(false);

  const standardActions = useMemo(
    () => actions.filter((action) => action.tone !== "destructive"),
    [actions],
  );
  const destructiveActions = useMemo(
    () => actions.filter((action) => action.tone === "destructive"),
    [actions],
  );

  const handleDismiss = useCallback((): void => {
    haptics.trigger("selection");
    if (onCancel !== undefined) {
      onCancel();
    }
    onOpenChange(false);
  }, [haptics, onCancel, onOpenChange]);

  const handleActionPress = useCallback(
    (action: ActionSheetAction): void => {
      if (action.disabled === true) {
        return;
      }
      haptics.trigger(action.tone === "destructive" ? "warningError" : "selection");
      if (action.onPress !== undefined) {
        action.onPress();
      }
      onOpenChange(false);
    },
    [haptics, onOpenChange],
  );

  const sheetContainerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      width: "100%",
      maxWidth: 440,
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2"] ?? 8,
      paddingInline: tokens.spacing["3"] ?? 12,
      paddingBottom: tokens.spacing["3"] ?? 12,
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [tokens.spacing, style]);

  const handleBackdropPointerDown = useCallback((): void => {
    pointerDownInsidePanelRef.current = false;
  }, []);

  const handleBackdropClick = useCallback((): void => {
    if (pointerDownInsidePanelRef.current) {
      pointerDownInsidePanelRef.current = false;
      return;
    }
    if (closeOnBackdropPress) {
      handleDismiss();
    }
  }, [closeOnBackdropPress, handleDismiss]);

  const handleDialogPointerDown = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      pointerDownInsidePanelRef.current = true;
      event.stopPropagation();
    },
    [],
  );

  const handleDialogClick = useCallback((event: { readonly stopPropagation: () => void }): void => {
    pointerDownInsidePanelRef.current = false;
    event.stopPropagation();
  }, []);

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [schemeTokens.scrim, config.defaults.sheet.backdropBlur, reducedTransparency],
  );

  const safeAreaEdges: ReadonlyArray<"bottom"> =
    config.layout.safeArea === "none" ? [] : ["bottom"];

  if (!presence.isMounted) {
    return null;
  }

  let backdropAnimation: string | undefined;
  let sheetAnimation: string | undefined;
  if (!isMotionReduced) {
    backdropAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
    sheetAnimation = isExiting
      ? "vx-sheet-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-sheet-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
  }

  return (
    <PortalPrimitive
      disabled={portalDisabled}
      onRequestClose={handleDismiss}
      visible={presence.isMounted}
    >
      <Box
        id={id}
        ref={ref}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: config.layout.zIndex.modal,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
        testId={testId}
      >
        <Box
          ariaHidden
          onClick={closeOnBackdropPress ? handleBackdropClick : undefined}
          onPointerDown={handleBackdropPointerDown}
          style={{
            position: "absolute",
            inset: 0,
            ...backdropBlurStyle,
            animation: backdropAnimation,
          }}
          testId={testId !== undefined ? `${testId}-backdrop` : undefined}
        />

        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={handleDismiss}
          restoreFocus
          style={{ position: "relative", width: "100%", display: "flex", justifyContent: "center" }}
          trapped
        >
          <SafeAreaPrimitive edges={safeAreaEdges} style={sheetContainerStyle}>
            <Box
              ariaDescribedBy={message !== undefined ? messageId : undefined}
              ariaLabel={title === undefined ? (ariaLabel ?? "Action sheet") : undefined}
              ariaLabelledBy={title !== undefined ? titleId : undefined}
              ariaModal
              onClick={handleDialogClick}
              onPointerDown={handleDialogPointerDown}
              role="dialog"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: tokens.spacing["2"] ?? 8,
                width: "100%",
                animation: sheetAnimation,
              }}
              testId={testId !== undefined ? `${testId}-dialog` : undefined}
            >
              <SurfaceFrame
                emphasis="soft"
                radius={tokens.radii.lg}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                  width: "100%",
                }}
                tier="floating"
                tone="neutral"
              >
                {title !== undefined || message !== undefined ? (
                  <Box
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                      gap: tokens.spacing["1"] ?? 4,
                      paddingInline: tokens.spacing["4"] ?? 16,
                      paddingBlock: tokens.spacing["3"] ?? 12,
                      borderBottomWidth: 1,
                      borderStyle: "solid",
                      borderBottomColor: schemeTokens.borderSubtle,
                    }}
                  >
                    {title !== undefined ? (
                      <TextPrimitive
                        as="span"
                        id={titleId}
                        style={{
                          fontFamily: config.typography.fontFamily.sans.join(", "),
                          fontSize: tokens.typography.sm.fontSize,
                          lineHeight: `${tokens.typography.sm.lineHeight}px`,
                          fontWeight: resolveFontWeight(config.typography.weights.semibold),
                          color: schemeTokens.foreground,
                        }}
                      >
                        {title}
                      </TextPrimitive>
                    ) : null}
                    {message !== undefined ? (
                      <TextPrimitive
                        as="span"
                        id={messageId}
                        style={{
                          fontFamily: config.typography.fontFamily.sans.join(", "),
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${tokens.typography.xs.lineHeight}px`,
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {message}
                      </TextPrimitive>
                    ) : null}
                  </Box>
                ) : null}

                {standardActions.length > 0 ? (
                  <Box
                    role="group"
                    style={{ display: "flex", flexDirection: "column" }}
                    testId={testId !== undefined ? `${testId}-standard-group` : undefined}
                  >
                    {standardActions.map((action, index) => (
                      <StaggeredActionRow
                        durationScale={config.motion.durationScale}
                        index={index}
                        key={action.id}
                        reducedMotion={isMotionReduced}
                      >
                        <PressablePrimitive
                          disabled={action.disabled === true}
                          onPress={() => {
                            handleActionPress(action);
                          }}
                          onPressIn={() => {
                            if (action.disabled !== true) {
                              setPressedId(action.id);
                            }
                          }}
                          onPressOut={() => {
                            setPressedId((prev) => (prev === action.id ? null : prev));
                          }}
                          style={{
                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: tokens.spacing["2"] ?? 8,
                            minHeight: 48,
                            paddingInline: tokens.spacing["4"] ?? 16,
                            paddingBlock: tokens.spacing["3"] ?? 12,
                            borderWidth: 0,
                            borderTopWidth: index > 0 ? 1 : 0,
                            borderStyle: "solid",
                            borderTopColor: schemeTokens.borderSubtle,
                            backgroundColor:
                              pressedId === action.id
                                ? schemeTokens.ramps.neutral.step4
                                : "transparent",
                            color: schemeTokens.foreground,
                            opacity: action.disabled === true ? 0.5 : 1,
                            width: "100%",
                            boxSizing: "border-box",
                            transition: !isMotionReduced
                              ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                              : undefined,
                          }}
                          testId={
                            testId !== undefined ? `${testId}-action-${action.id}` : undefined
                          }
                          type="button"
                        >
                          {action.icon !== undefined ? (
                            <Box
                              ariaHidden
                              style={{ display: "inline-flex", alignItems: "center" }}
                            >
                              {action.icon}
                            </Box>
                          ) : null}
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily: config.typography.fontFamily.sans.join(", "),
                              fontSize: tokens.typography.md.fontSize,
                              lineHeight: `${tokens.typography.md.lineHeight}px`,
                              fontWeight: resolveFontWeight(config.typography.weights.medium),
                              color: schemeTokens.ramps.brand.step11,
                            }}
                          >
                            {action.label}
                          </TextPrimitive>
                        </PressablePrimitive>
                      </StaggeredActionRow>
                    ))}
                  </Box>
                ) : null}

                {destructiveActions.length > 0 ? (
                  <Box
                    role="group"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      borderTopWidth: standardActions.length > 0 ? 1 : 0,
                      borderStyle: "solid",
                      borderTopColor: schemeTokens.borderStrong,
                    }}
                    testId={testId !== undefined ? `${testId}-destructive-group` : undefined}
                  >
                    {destructiveActions.map((action, index) => (
                      <StaggeredActionRow
                        durationScale={config.motion.durationScale}
                        index={standardActions.length + index}
                        key={action.id}
                        reducedMotion={isMotionReduced}
                      >
                        <PressablePrimitive
                          disabled={action.disabled === true}
                          onPress={() => {
                            handleActionPress(action);
                          }}
                          onPressIn={() => {
                            if (action.disabled !== true) {
                              setPressedId(action.id);
                            }
                          }}
                          onPressOut={() => {
                            setPressedId((prev) => (prev === action.id ? null : prev));
                          }}
                          style={{
                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: tokens.spacing["2"] ?? 8,
                            minHeight: 48,
                            paddingInline: tokens.spacing["4"] ?? 16,
                            paddingBlock: tokens.spacing["3"] ?? 12,
                            borderWidth: 0,
                            borderTopWidth: index > 0 ? 1 : 0,
                            borderStyle: "solid",
                            borderTopColor: schemeTokens.borderSubtle,
                            backgroundColor:
                              pressedId === action.id
                                ? schemeTokens.ramps.danger.step3
                                : "transparent",
                            color: schemeTokens.ramps.danger.step11,
                            opacity: action.disabled === true ? 0.5 : 1,
                            width: "100%",
                            boxSizing: "border-box",
                            transition: !isMotionReduced
                              ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                              : undefined,
                          }}
                          testId={
                            testId !== undefined ? `${testId}-action-${action.id}` : undefined
                          }
                          type="button"
                        >
                          {action.icon !== undefined ? (
                            <Box
                              ariaHidden
                              style={{ display: "inline-flex", alignItems: "center" }}
                            >
                              {action.icon}
                            </Box>
                          ) : null}
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily: config.typography.fontFamily.sans.join(", "),
                              fontSize: tokens.typography.md.fontSize,
                              lineHeight: `${tokens.typography.md.lineHeight}px`,
                              fontWeight: resolveFontWeight(config.typography.weights.semibold),
                              color: schemeTokens.ramps.danger.step11,
                            }}
                          >
                            {action.label}
                          </TextPrimitive>
                        </PressablePrimitive>
                      </StaggeredActionRow>
                    ))}
                  </Box>
                ) : null}
              </SurfaceFrame>

              <SurfaceFrame
                emphasis="soft"
                radius={tokens.radii.full}
                style={{ display: "flex", overflow: "hidden", width: "100%" }}
                tier="floating"
                tone="neutral"
              >
                <PressablePrimitive
                  onPress={handleDismiss}
                  onPressIn={() => {
                    setPressedId("__cancel__");
                  }}
                  onPressOut={() => {
                    setPressedId((prev) => (prev === "__cancel__" ? null : prev));
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: 48,
                    paddingInline: tokens.spacing["4"] ?? 16,
                    paddingBlock: tokens.spacing["3"] ?? 12,
                    borderWidth: 0,
                    backgroundColor:
                      pressedId === "__cancel__" ? schemeTokens.ramps.neutral.step4 : "transparent",
                    width: "100%",
                    boxSizing: "border-box",
                    transition: !isMotionReduced
                      ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={testId !== undefined ? `${testId}-cancel` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.sans.join(", "),
                      fontSize: tokens.typography.md.fontSize,
                      lineHeight: `${tokens.typography.md.lineHeight}px`,
                      fontWeight: resolveFontWeight(config.typography.weights.semibold),
                      color: schemeTokens.foreground,
                    }}
                  >
                    {cancelLabel}
                  </TextPrimitive>
                </PressablePrimitive>
              </SurfaceFrame>
            </Box>
          </SafeAreaPrimitive>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
