import { useCallback, useId, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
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
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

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
  const tactile = useTactileFeedback();
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [focusRingVisible, setFocusRingVisible] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  useBodyScrollLock(open);
  const presence = usePresence(open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const messageId = useId();
  const pointerDownInsidePanelRef = useRef(false);
  const rowRefs = useRef<Map<string, unknown>>(new Map());

  const standardActions = useMemo(
    () => actions.filter((action) => action.tone !== "destructive"),
    [actions],
  );
  const destructiveActions = useMemo(
    () => actions.filter((action) => action.tone === "destructive"),
    [actions],
  );
  const focusableRowIds = useMemo(
    () => [
      ...standardActions.filter((action) => action.disabled !== true).map((action) => action.id),
      ...destructiveActions.filter((action) => action.disabled !== true).map((action) => action.id),
      "__cancel__",
    ],
    [destructiveActions, standardActions],
  );

  const registerRowRef = useCallback((rowId: string, node: unknown): void => {
    if (node === null) {
      rowRefs.current.delete(rowId);
    } else {
      rowRefs.current.set(rowId, node);
    }
  }, []);

  const handleDismiss = useCallback((): void => {
    tactile.trigger("selection");
    if (onCancel !== undefined) {
      onCancel();
    }
    onOpenChange(false);
  }, [onCancel, onOpenChange, tactile]);

  const handleActionPress = useCallback(
    (action: ActionSheetAction): void => {
      if (action.disabled === true) {
        return;
      }
      tactile.trigger(action.tone === "destructive" ? "warningError" : "selection");
      if (action.onPress !== undefined) {
        action.onPress();
      }
      onOpenChange(false);
    },
    [onOpenChange, tactile],
  );

  const swipe = useSwipeGesture({
    axis: "vertical",
    allowPositive: true,
    allowNegative: false,
    onSwipeCommit: () => {
      handleDismiss();
    },
  });

  const handleDialogKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (focusableRowIds.length === 0) {
        return;
      }
      const currentIdx = focusedId !== null ? focusableRowIds.indexOf(focusedId) : -1;
      let nextIdx: number | null = null;
      if (event.key === "ArrowDown") {
        nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % focusableRowIds.length;
      } else if (event.key === "ArrowUp") {
        nextIdx =
          currentIdx <= 0 ? focusableRowIds.length - 1 : (currentIdx - 1) % focusableRowIds.length;
      } else if (event.key === "Home") {
        nextIdx = 0;
      } else if (event.key === "End") {
        nextIdx = focusableRowIds.length - 1;
      }

      if (nextIdx === null) {
        return;
      }
      event.preventDefault();
      const targetId = focusableRowIds[nextIdx];
      if (targetId !== undefined) {
        setFocusedId(targetId);
        focusDomElement(rowRefs.current.get(targetId));
        tactile.trigger("selection");
      }
    },
    [focusedId, focusableRowIds, tactile],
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
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
      readonly stopPropagation: () => void;
    }): void => {
      pointerDownInsidePanelRef.current = true;
      event.stopPropagation();
      swipe.handlers.onPointerDown({
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      });
    },
    [swipe.handlers],
  );

  const handleDialogPointerMove = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      swipe.handlers.onPointerMove({
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      });
    },
    [swipe.handlers],
  );

  const handleDialogPointerUp = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      swipe.handlers.onPointerUp({
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      });
    },
    [swipe.handlers],
  );

  const handleDialogPointerCancel = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      swipe.handlers.onPointerCancel({
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      });
    },
    [swipe.handlers],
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

  const dividerWidth = Math.max(1, config.surface.border.width);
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
      layer={config.layout.zIndex.modal}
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
              onKeyDown={handleDialogKeyDown}
              onLostPointerCapture={handleDialogPointerCancel}
              onPointerCancel={handleDialogPointerCancel}
              onPointerDown={handleDialogPointerDown}
              onPointerMove={handleDialogPointerMove}
              onPointerUp={handleDialogPointerUp}
              role="dialog"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: tokens.spacing["2"] ?? 8,
                width: "100%",
                transform:
                  swipe.offsetPx !== 0
                    ? `translate3d(0, ${String(swipe.offsetPx)}px, 0)`
                    : undefined,
                transition:
                  swipe.isSwiping || isMotionReduced
                    ? "none"
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                animation: sheetAnimation,
              }}
              testId={testId !== undefined ? `${testId}-dialog` : undefined}
            >
              <SurfaceFrame
                emphasis="soft"
                radius={tokens.radii.xl}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                  width: "100%",
                }}
                tier="overlay"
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
                      borderWidth: 0,
                      borderBottomWidth: dividerWidth,
                      borderStyle: "solid",
                      borderBottomColor: schemeTokens.borderSubtle,
                    }}
                  >
                    {title !== undefined ? (
                      <TextPrimitive
                        as="span"
                        id={titleId}
                        style={{
                          fontFamily:
                            config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                          fontFamily:
                            config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                          ref={(node) => {
                            registerRowRef(action.id, node);
                          }}
                          onBlur={() => {
                            setFocusedId((prev) => (prev === action.id ? null : prev));
                          }}
                          onFocus={() => {
                            setFocusedId(action.id);
                            setFocusRingVisible(shouldShowFocusRing());
                          }}
                          onHoverIn={() => {
                            if (action.disabled !== true) {
                              setHoveredId(action.id);
                            }
                          }}
                          onHoverOut={() => {
                            setHoveredId((prev) => (prev === action.id ? null : prev));
                            setPressedId((prev) => (prev === action.id ? null : prev));
                          }}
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
                            borderTopWidth: index > 0 ? dividerWidth : 0,
                            borderStyle: "solid",
                            borderTopColor: schemeTokens.borderSubtle,
                            backgroundColor: (() => {
                              if (pressedId === action.id) {
                                return schemeTokens.ramps.neutral.step4;
                              }
                              if (hoveredId === action.id) {
                                return schemeTokens.ramps.neutral.step3;
                              }
                              return "transparent";
                            })(),
                            color: schemeTokens.ramps.brand.step11,
                            outline: "none",
                            boxShadow:
                              focusRingVisible && focusedId === action.id
                                ? `inset 0 0 0 ${String(config.interaction.focusRing.width)}px ${schemeTokens.focusRing}`
                                : undefined,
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
                            <TextPrimitive
                              as="span"
                              style={{ display: "inline-flex", alignItems: "center" }}
                            >
                              {action.icon}
                            </TextPrimitive>
                          ) : null}
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily:
                                config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                      borderWidth: 0,
                      borderTopWidth: standardActions.length > 0 ? dividerWidth : 0,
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
                          ref={(node) => {
                            registerRowRef(action.id, node);
                          }}
                          onBlur={() => {
                            setFocusedId((prev) => (prev === action.id ? null : prev));
                          }}
                          onFocus={() => {
                            setFocusedId(action.id);
                            setFocusRingVisible(shouldShowFocusRing());
                          }}
                          onHoverIn={() => {
                            if (action.disabled !== true) {
                              setHoveredId(action.id);
                            }
                          }}
                          onHoverOut={() => {
                            setHoveredId((prev) => (prev === action.id ? null : prev));
                            setPressedId((prev) => (prev === action.id ? null : prev));
                          }}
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
                            borderTopWidth: index > 0 ? dividerWidth : 0,
                            borderStyle: "solid",
                            borderTopColor: schemeTokens.borderSubtle,
                            backgroundColor: (() => {
                              if (pressedId === action.id) {
                                return schemeTokens.ramps.danger.step4;
                              }
                              if (hoveredId === action.id) {
                                return schemeTokens.ramps.danger.step3;
                              }
                              return "transparent";
                            })(),
                            color: schemeTokens.ramps.danger.step11,
                            outline: "none",
                            boxShadow:
                              focusRingVisible && focusedId === action.id
                                ? `inset 0 0 0 ${String(config.interaction.focusRing.width)}px ${schemeTokens.focusRing}`
                                : undefined,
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
                            <TextPrimitive
                              as="span"
                              style={{ display: "inline-flex", alignItems: "center" }}
                            >
                              {action.icon}
                            </TextPrimitive>
                          ) : null}
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily:
                                config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                radius={tokens.radii.xl}
                style={{ display: "flex", overflow: "hidden", width: "100%" }}
                tier="overlay"
                tone="neutral"
              >
                <PressablePrimitive
                  ref={(node) => {
                    registerRowRef("__cancel__", node);
                  }}
                  onBlur={() => {
                    setFocusedId((prev) => (prev === "__cancel__" ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedId("__cancel__");
                    setFocusRingVisible(shouldShowFocusRing());
                  }}
                  onHoverIn={() => {
                    setHoveredId("__cancel__");
                  }}
                  onHoverOut={() => {
                    setHoveredId((prev) => (prev === "__cancel__" ? null : prev));
                    setPressedId((prev) => (prev === "__cancel__" ? null : prev));
                  }}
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
                    backgroundColor: (() => {
                      if (pressedId === "__cancel__") {
                        return schemeTokens.ramps.neutral.step4;
                      }
                      if (hoveredId === "__cancel__") {
                        return schemeTokens.ramps.neutral.step3;
                      }
                      return "transparent";
                    })(),
                    outline: "none",
                    boxShadow:
                      focusRingVisible && focusedId === "__cancel__"
                        ? `inset 0 0 0 ${String(config.interaction.focusRing.width)}px ${schemeTokens.focusRing}`
                        : undefined,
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
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
