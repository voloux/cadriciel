import { useCallback, useId, useMemo, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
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
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  IconSlot,
  PanelSizeStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { ActionSheetController } from "../controllers/action_sheet_controller.js";
import { ActionSheetStyleResolver } from "../styles/action_sheet_style_resolver.js";
import { StaggeredActionRow } from "./StaggeredActionRow.js";

import type { ReactElement } from "react";

import type { DisclosureState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActionSheetAction } from "../types/action_sheet_action.js";
import type { ActionSheetKeyEvent } from "../types/action_sheet_key_event.js";
import type { ActionSheetPointerEvent } from "../types/action_sheet_pointer_event.js";
import type { ActionSheetProps } from "../types/action_sheet_props.js";

export function ActionSheet(props: ActionSheetProps): ReactElement | null {
  const {
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
    title,
    message,
    actions,
    cancelLabel,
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
  const { messages } = useVolouxMessages();
  const keyboardHeight = useKeyboardHeight();
  const resolvedCancelLabel = cancelLabel ?? messages.cancel;
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [focusRingVisible, setFocusRingVisible] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const { open, setOpen } = useControlledOpen({
    componentName: "ActionSheet",
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
  });

  // Rows do not hear that the pointer or the focus has left them when they are removed.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setPressedId(null);
      setHoveredId(null);
      setFocusedId(null);
    }
  }

  const [, controller] = useMvcController<DisclosureState, ActionSheetController>(
    () => new ActionSheetController(open),
    (instance) => {
      instance.syncOptions({ open, closeOnBackdropPress, onCancel, onOpenChange: setOpen });
    },
  );

  useBodyScrollLock(open);
  const presence = usePresence(open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const titleId = useId();
  const messageId = useId();

  const { standardActions, destructiveActions, focusableRowIds } = useMemo(
    () => ActionSheetController.partitionActions(actions),
    [actions],
  );

  const registerRowRef = useCallback(
    (rowId: string, node: unknown): void => {
      controller.registerRowRef(rowId, node);
    },
    [controller],
  );

  const triggerSelectionTactile = useCallback((): void => {
    tactile.trigger("selection");
  }, [tactile]);

  const handleCancel = useCallback((): void => {
    controller.requestDismiss(triggerSelectionTactile);
  }, [controller, triggerSelectionTactile]);

  const handleEscape = useCallback((): void => {
    controller.requestDismiss(triggerSelectionTactile, "escape-key");
  }, [controller, triggerSelectionTactile]);

  const handleActionPress = useCallback(
    (action: ActionSheetAction): void => {
      controller.triggerAction(action, (tone) => {
        tactile.trigger(tone);
      });
    },
    [controller, tactile],
  );

  const swipe = useSwipeGesture({
    axis: "vertical",
    allowPositive: true,
    allowNegative: false,
    onSwipeCommit: () => {
      controller.requestDismiss(triggerSelectionTactile, "swipe-dismiss");
    },
  });

  const handleDialogKeyDown = useCallback(
    (event: ActionSheetKeyEvent): void => {
      controller.handleDialogKeyDown(
        event,
        focusableRowIds,
        focusedId,
        setFocusedId,
        triggerSelectionTactile,
      );
    },
    [controller, focusedId, focusableRowIds, triggerSelectionTactile],
  );

  const { frame: frameStyle, panel: sheetContainerStyle } = useMemo(() => {
    const { frame, panel } = PanelSizeStyleResolver.split({
      style,
      own: { width: "100%", maxWidth: 440, maxHeight: "100dvh" },
    });
    const base: PrimitiveStyle = {
      position: "relative",
      ...PanelSizeStyleResolver.FRAME,
      gap: tokens.spacing["2"] ?? 8,
      paddingInline: tokens.spacing["3"] ?? 12,
      paddingBottom: tokens.spacing["3"] ?? 12,
      boxSizing: "border-box",
    };
    return { frame, panel: { ...base, ...panel } };
  }, [tokens.spacing, style]);

  const handleBackdropPointerDown = useCallback((): void => {
    controller.handleBackdropPointerDown();
  }, [controller]);

  const handleBackdropClick = useCallback((): void => {
    controller.handleBackdropClick(triggerSelectionTactile);
  }, [controller, triggerSelectionTactile]);

  const handleDialogPointerDown = useCallback(
    (event: ActionSheetPointerEvent): void => {
      controller.handleDialogPointerDown();
      event.stopPropagation();
      swipe.handlers.onPointerDown(event);
    },
    [controller, swipe.handlers],
  );

  const handleDialogClick = useCallback(
    (event: { readonly stopPropagation: () => void }): void => {
      controller.handleDialogClick();
      event.stopPropagation();
    },
    [controller],
  );

  const backdropBlurStyle = useMemo(
    () =>
      SurfaceEffectsResolver.resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [schemeTokens.scrim, config.defaults.sheet.backdropBlur, reducedTransparency],
  );

  const dividerWidth = Math.max(1, config.surface.border.width);
  const hasHeader = title !== undefined || message !== undefined;
  const panelRadius = ComponentTokenOverrideResolver.resolveRadius(
    tokens,
    "modalRadius",
    tokens.radii.xl,
  );
  const resolveRowCorners = (isFirst: boolean, isLast: boolean): PrimitiveStyle =>
    ActionSheetStyleResolver.resolveRowCorners({
      panelRadius,
      borderWidth: config.surface.border.width,
      isFirst,
      isLast,
    });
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

  const cancelRowId = ActionSheetController.CANCEL_ROW_ID;

  return (
    <PortalPrimitive
      disabled={portalDisabled}
      layer={config.layout.zIndex.modal}
      onRequestClose={open ? handleEscape : undefined}
      visible={presence.isMounted}
    >
      <Box
        dataAttributes={presence.dataAttributes}
        id={id}
        inert={presence.exitingProps.inert}
        ref={ref}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: config.layout.zIndex.modal,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          alignItems: "center",
          // Even a sheet with many actions leaves room to press beside it.
          paddingBlockStart: tokens.spacing["6"] ?? 24,
          paddingBlockEnd: keyboardHeight > 0 ? keyboardHeight : undefined,
          pointerEvents: presence.exitingProps.style?.pointerEvents,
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
          finalFocusRef={props.finalFocusRef}
          initialFocusRef={props.initialFocusRef}
          onEscapeKeyDown={open ? handleEscape : undefined}
          restoreFocus
          style={{
            position: "relative",
            ...PanelSizeStyleResolver.FRAME,
            ...frameStyle,
            touchAction: swipe.touchAction,
          }}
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
              onLostPointerCapture={swipe.handlers.onLostPointerCapture}
              onPointerCancel={swipe.handlers.onPointerCancel}
              onPointerDown={handleDialogPointerDown}
              onPointerMove={swipe.handlers.onPointerMove}
              onPointerUp={swipe.handlers.onPointerUp}
              role="dialog"
              style={{
                ...PanelSizeStyleResolver.FRAME,
                gap: tokens.spacing["2"] ?? 8,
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
              swipeDirections={swipe.swipeDirections}
              testId={testId !== undefined ? `${testId}-dialog` : undefined}
            >
              <SurfaceFrame
                emphasis="soft"
                radius={panelRadius}
                style={{ ...PanelSizeStyleResolver.FRAME, overflow: "hidden" }}
                tier="overlay"
                tone="neutral"
              >
                <Box style={{ ...PanelSizeStyleResolver.FRAME, overflowY: "auto" }}>
                  {hasHeader ? (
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
                            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                            fontWeight: FontWeightStyleResolver.resolve(
                              config.typography.weights.semibold,
                            ),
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
                            lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
                            ref={(node) => {
                              registerRowRef(action.id, node);
                            }}
                            style={{
                              display: "flex",
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: tokens.spacing["2"] ?? 8,
                              minHeight: 48,
                              textAlign: "center",
                              paddingInline: tokens.spacing["4"] ?? 16,
                              paddingBlock: tokens.spacing["3"] ?? 12,
                              borderWidth: 0,
                              ...resolveRowCorners(
                                !hasHeader && index === 0,
                                destructiveActions.length === 0 &&
                                  index === standardActions.length - 1,
                              ),
                              borderTopWidth: index > 0 ? dividerWidth : 0,
                              borderStyle: "solid",
                              borderTopColor: schemeTokens.borderSubtle,
                              backgroundColor: (() => {
                                if (pressedId === action.id) {
                                  return TonalFillResolver.resolve(schemeTokens, "medium");
                                }
                                if (hoveredId === action.id) {
                                  return TonalFillResolver.resolve(schemeTokens);
                                }
                                return "transparent";
                              })(),
                              color: schemeTokens.ramps.brand.step11,
                              outline: "none",
                              boxShadow:
                                focusRingVisible && focusedId === action.id
                                  ? SurfaceEffectsResolver.resolveInsetFocusRingShadow(
                                      config.interaction.focusRing,
                                      schemeTokens,
                                    )
                                  : undefined,
                              opacity:
                                action.disabled === true ? config.interaction.disabledOpacity : 1,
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
                                <IconSlot
                                  icon={action.icon}
                                  size={TextScaleResolver.resolve(tokens, 18)}
                                />
                              </TextPrimitive>
                            ) : null}
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily:
                                  config.typography.fontFamily[config.typography.roles.ui].join(
                                    ", ",
                                  ),
                                fontSize: tokens.typography.md.fontSize,
                                lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
                                fontWeight: FontWeightStyleResolver.resolve(
                                  config.typography.weights.medium,
                                ),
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
                            ref={(node) => {
                              registerRowRef(action.id, node);
                            }}
                            style={{
                              display: "flex",
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: tokens.spacing["2"] ?? 8,
                              minHeight: 48,
                              textAlign: "center",
                              paddingInline: tokens.spacing["4"] ?? 16,
                              paddingBlock: tokens.spacing["3"] ?? 12,
                              borderWidth: 0,
                              ...resolveRowCorners(
                                !hasHeader && standardActions.length === 0 && index === 0,
                                index === destructiveActions.length - 1,
                              ),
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
                                  ? SurfaceEffectsResolver.resolveInsetFocusRingShadow(
                                      config.interaction.focusRing,
                                      schemeTokens,
                                    )
                                  : undefined,
                              opacity:
                                action.disabled === true ? config.interaction.disabledOpacity : 1,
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
                                <IconSlot
                                  icon={action.icon}
                                  size={TextScaleResolver.resolve(tokens, 18)}
                                />
                              </TextPrimitive>
                            ) : null}
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily:
                                  config.typography.fontFamily[config.typography.roles.ui].join(
                                    ", ",
                                  ),
                                fontSize: tokens.typography.md.fontSize,
                                lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
                                fontWeight: FontWeightStyleResolver.resolve(
                                  config.typography.weights.semibold,
                                ),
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
                </Box>
              </SurfaceFrame>

              <SurfaceFrame
                emphasis="soft"
                radius={panelRadius}
                style={{ display: "flex", flexShrink: 0, overflow: "hidden", width: "100%" }}
                tier="overlay"
                tone="neutral"
              >
                <PressablePrimitive
                  onBlur={() => {
                    setFocusedId((prev) => (prev === cancelRowId ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedId(cancelRowId);
                    setFocusRingVisible(shouldShowFocusRing());
                  }}
                  onHoverIn={() => {
                    setHoveredId(cancelRowId);
                  }}
                  onHoverOut={() => {
                    setHoveredId((prev) => (prev === cancelRowId ? null : prev));
                    setPressedId((prev) => (prev === cancelRowId ? null : prev));
                  }}
                  onPress={handleCancel}
                  onPressIn={() => {
                    setPressedId(cancelRowId);
                  }}
                  onPressOut={() => {
                    setPressedId((prev) => (prev === cancelRowId ? null : prev));
                  }}
                  ref={(node) => {
                    registerRowRef(cancelRowId, node);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: 48,
                    textAlign: "center",
                    paddingInline: tokens.spacing["4"] ?? 16,
                    paddingBlock: tokens.spacing["3"] ?? 12,
                    borderWidth: 0,
                    ...resolveRowCorners(true, true),
                    backgroundColor: (() => {
                      if (pressedId === cancelRowId) {
                        return TonalFillResolver.resolve(schemeTokens, "medium");
                      }
                      if (hoveredId === cancelRowId) {
                        return TonalFillResolver.resolve(schemeTokens);
                      }
                      return "transparent";
                    })(),
                    outline: "none",
                    boxShadow:
                      focusRingVisible && focusedId === cancelRowId
                        ? SurfaceEffectsResolver.resolveInsetFocusRingShadow(
                            config.interaction.focusRing,
                            schemeTokens,
                          )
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
                      lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
                      fontWeight: FontWeightStyleResolver.resolve(
                        config.typography.weights.semibold,
                      ),
                      color: schemeTokens.foreground,
                    }}
                  >
                    {resolvedCancelLabel}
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
