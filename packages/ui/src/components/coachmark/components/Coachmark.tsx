import { useCallback, useEffect, useId, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  BackdropColorResolver,
  SurfaceFrame,
  SurfaceRecipeController,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { CoachmarkController } from "../controllers/coachmark_controller.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CoachmarkProps } from "../types/coachmark_props.js";
import type { CoachmarkState } from "../types/coachmark_state.js";

export function Coachmark(props: CoachmarkProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction, reducedTransparency } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const cardRef = useRef<unknown>(null);

  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "Coachmark",
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange: props.onOpenChange,
  });

  const presence = usePresence(isOpen, { exitDurationMs: 160, elementRef: cardRef });
  const isExiting = presence.phase === "exiting";

  const [state, controller] = useMvcController<CoachmarkState, CoachmarkController>(
    () => new CoachmarkController(props.defaultStep ?? 0),
  );

  const { uncontrolledStep, targetRect, cardRect, hoveredBtn, focusedBtn } = state;
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const descriptionId = useId();
  const nextButtonRef = useRef<unknown>(null);

  const isControlled = props.currentStep !== undefined;
  const maxStepIndex = Math.max(0, props.steps.length - 1);
  const rawStep = isControlled ? props.currentStep : uncontrolledStep;
  const activeIndex = CoachmarkController.clampStep(rawStep, props.steps.length);
  const currentStepObj = props.steps[activeIndex];

  const { onStepChange, onFinish, onSkip } = props;

  const commitStep = useCallback(
    (nextIndex: number): void => {
      const clamped = controller.commitStep(nextIndex, props.steps.length, isControlled);
      if (onStepChange !== undefined) {
        onStepChange(clamped);
      }
    },
    [controller, props.steps.length, isControlled, onStepChange],
  );

  const handleBack = useCallback((): void => {
    if (activeIndex > 0) {
      if (activeIndex === 1) {
        // The Back button unmounts on the first step; keep focus inside the dialog.
        DomInteractionController.focusDomElement(nextButtonRef.current);
      }
      commitStep(activeIndex - 1);
    }
  }, [activeIndex, commitStep]);

  const handleNext = useCallback((): void => {
    if (activeIndex >= maxStepIndex) {
      if (setOpen(false, "item-press") && onFinish !== undefined) {
        onFinish();
      }
      return;
    }
    commitStep(activeIndex + 1);
  }, [activeIndex, maxStepIndex, onFinish, commitStep, setOpen]);

  const handleSkip = useCallback((): void => {
    if (setOpen(false, "close-button") && onSkip !== undefined) {
      onSkip();
    }
  }, [onSkip, setOpen]);

  const handleKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (setOpen(false, "escape-key") && onSkip !== undefined) {
          onSkip();
        }
      }
    },
    [onSkip, setOpen],
  );

  useEffect(() => {
    const hostDocument = DomInteractionController.getHostDocument();
    if (!isOpen || hostDocument === undefined) {
      return undefined;
    }
    const onDocumentKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        if (setOpen(false, "escape-key") && onSkip !== undefined) {
          onSkip();
        }
      }
    };
    hostDocument.addEventListener("keydown", onDocumentKeyDown);
    return (): void => {
      hostDocument.removeEventListener("keydown", onDocumentKeyDown);
    };
  }, [isOpen, onSkip, setOpen]);

  const targetRef = currentStepObj?.targetRef;
  const targetSelector = currentStepObj?.targetSelector;

  const isPresenceMounted = presence.isMounted;

  useEffect(() => {
    const syncTargetRect = (): void => {
      if (!isOpen) {
        // Keep the last rect while the exit animation runs so the card stays anchored in its
        // portal; only forget it once the coachmark has unmounted.
        if (!isPresenceMounted) {
          controller.setTargetRect(null);
        }
        return;
      }
      const el = CoachmarkController.resolveStepTarget(currentStepObj);
      if (el === null || el === undefined) {
        controller.setTargetRect(null);
        return;
      }
      controller.setTargetRect(CoachmarkController.readElementRect(el));
    };

    if (isOpen) {
      const targetEl = CoachmarkController.resolveStepTarget(currentStepObj);
      CoachmarkController.scrollTargetIntoView(targetEl, reducedMotion);
    }

    syncTargetRect();

    const win = CoachmarkController.getHostWindow();
    if (!isOpen || win === undefined) {
      return undefined;
    }
    win.addEventListener("resize", syncTargetRect);
    win.addEventListener("scroll", syncTargetRect, true);
    return (): void => {
      win.removeEventListener("resize", syncTargetRect);
      win.removeEventListener("scroll", syncTargetRect, true);
    };
  }, [
    isOpen,
    isPresenceMounted,
    currentStepObj,
    targetRef,
    targetSelector,
    activeIndex,
    reducedMotion,
    controller,
  ]);

  const hasTargetRect = targetRect !== null;

  useEffect(() => {
    // The spotlight variant is modal: move focus into it once it is mounted in its portal.
    if (isOpen && hasTargetRect) {
      DomInteractionController.focusDomElement(nextButtonRef.current);
    }
  }, [isOpen, hasTargetRect]);

  const handleCardMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleCardMeasure(rect);
    },
    [controller],
  );

  const spotlightPad =
    currentStepObj?.spotlightPadding ?? CoachmarkController.DEFAULT_SPOTLIGHT_PADDING;
  const spotlightRect = useMemo(
    (): BoundingRect => CoachmarkController.computeSpotlightRect(targetRect, spotlightPad),
    [targetRect, spotlightPad],
  );

  const floatingPos = useFloatingPosition({
    open: isPresenceMounted && targetRect !== null,
    anchorRect: spotlightRect,
    floatingRect: cardRect,
    placement: currentStepObj?.placement ?? "bottom",
    direction,
    offset: 12,
    padding: 12,
  });

  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      padding: tokens.spacing["4"] ?? 16,
      maxWidth: 360,
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

  if (!presence.isMounted || props.steps.length === 0) {
    return null;
  }

  const current = currentStepObj;
  if (current === undefined) {
    return null;
  }

  const isFirst = activeIndex === 0;
  const isLast = activeIndex === maxStepIndex;
  const tone = props.tone ?? "brand";
  const toneRamp = schemeTokens.ramps[tone];
  const hasSpotlightTarget = targetRect !== null;

  let cardAnimation: string | undefined;
  let spotlightFadeAnimation: string | undefined;
  if (!isMotionReduced) {
    cardAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    spotlightFadeAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
  }

  const caretSide = floatingPos.placement.split("-")[0];
  let caretStyle: PrimitiveStyle | null = null;
  if (hasSpotlightTarget) {
    const { borderColor, borderWidth } = SurfaceRecipeController.resolve(tokens, {
      scheme,
      tier: "overlay",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      reducedTransparency,
    });
    // Half of the arrow lies outside of the card, however thick the border of the card is.
    const caretOutset = -5 - Math.max(0, borderWidth - 1);
    const baseCaret: PrimitiveStyle = {
      position: "absolute",
      width: 10,
      height: 10,
      backgroundColor: BackdropColorResolver.resolve(schemeTokens),
      borderColor,
      borderStyle: "solid",
      borderWidth: 0,
      transform: "rotate(45deg)",
      pointerEvents: "none",
    };
    if (caretSide === "top") {
      caretStyle = {
        ...baseCaret,
        bottom: caretOutset,
        left: "50%",
        marginLeft: -5,
        borderBottomWidth: borderWidth,
        borderRightWidth: borderWidth,
      };
    } else if (caretSide === "left") {
      caretStyle = {
        ...baseCaret,
        right: caretOutset,
        top: "50%",
        marginTop: -5,
        borderTopWidth: borderWidth,
        borderRightWidth: borderWidth,
      };
    } else if (caretSide === "right") {
      caretStyle = {
        ...baseCaret,
        left: caretOutset,
        top: "50%",
        marginTop: -5,
        borderBottomWidth: borderWidth,
        borderLeftWidth: borderWidth,
      };
    } else {
      caretStyle = {
        ...baseCaret,
        top: caretOutset,
        left: "50%",
        marginLeft: -5,
        borderTopWidth: borderWidth,
        borderLeftWidth: borderWidth,
      };
    }
  }

  const dialogCard = (
    <Box
      ariaDescribedBy={descriptionId}
      ariaLabel={props.ariaLabel ?? current.title}
      ariaModal={hasSpotlightTarget}
      dataAttributes={{ ...presence.dataAttributes, ...floatingPos.floatingDataAttributes }}
      id={props.id}
      inert={presence.exitingProps.inert}
      onKeyDown={handleKeyDown}
      ref={cardRef}
      role="dialog"
      style={{ display: "inline-flex", pointerEvents: presence.exitingProps.style?.pointerEvents }}
      tabIndex={-1}
      testId={props.testId}
    >
      <FocusScopePrimitive
        restoreFocus={hasSpotlightTarget}
        style={{ display: "inline-flex" }}
        trapped={hasSpotlightTarget}
      >
        <SurfaceFrame
          as="div"
          emphasis="soft"
          radius={ComponentTokenOverrideResolver.resolveRadius(
            tokens,
            "popoverRadius",
            tokens.radii.lg,
          )}
          style={{
            ...frameStyle,
            position: "relative",
            overflow: "visible",
            animation: cardAnimation,
          }}
          tier="overlay"
          tone="neutral"
        >
          {caretStyle !== null ? <Box ariaHidden style={caretStyle} /> : null}
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            {current.targetLabel !== undefined && current.targetLabel.length > 0 ? (
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                  color: toneRamp.step11,
                }}
                testId={props.testId !== undefined ? `${props.testId}-target` : undefined}
              >
                {current.targetLabel}
              </TextPrimitive>
            ) : (
              <Box ariaHidden style={{ flex: 1 }} />
            )}
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                fontVariantNumeric: "tabular-nums",
                color: schemeTokens.foregroundMuted,
              }}
              testId={props.testId !== undefined ? `${props.testId}-counter` : undefined}
            >
              {`${String(activeIndex + 1)} / ${String(props.steps.length)}`}
            </TextPrimitive>
          </Box>

          <Box ariaLive="polite" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <TextPrimitive
              as="span"
              style={{
                ...HeadingTextStyleResolver.resolve(config, tokens.typography.md),
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                color: schemeTokens.foreground,
              }}
            >
              {current.title}
            </TextPrimitive>
            <TextPrimitive
              as="span"
              id={descriptionId}
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                color: schemeTokens.foregroundMuted,
                textWrap: config.typography.textWrapBody,
              }}
            >
              {current.description}
            </TextPrimitive>
          </Box>

          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <Box
              ariaLabel={`Step ${String(activeIndex + 1)} of ${String(props.steps.length)}`}
              role="group"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              testId={props.testId !== undefined ? `${props.testId}-dots` : undefined}
            >
              {props.steps.map((step, stepIndex) => {
                const stepKey = step.id ?? `coachmark-step-${String(stepIndex)}`;
                const isCurrent = stepIndex === activeIndex;
                return (
                  <PressablePrimitive
                    ariaCurrent={isCurrent ? "step" : undefined}
                    ariaLabel={`Go to step ${String(stepIndex + 1)}: ${step.title}`}
                    key={stepKey}
                    onPress={() => {
                      commitStep(stepIndex);
                    }}
                    style={{
                      width: isCurrent ? 16 : 8,
                      height: 8,
                      padding: 0,
                      borderWidth: 0,
                      borderRadius: tokens.radii.full,
                      backgroundColor: isCurrent ? toneRamp.step9 : toneRamp.step6,
                      transition: !isMotionReduced
                        ? "width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                        : undefined,
                    }}
                    type="button"
                  />
                );
              })}
            </Box>

            <Box style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <PressablePrimitive
                onBlur={() => {
                  controller.handleBlur("skip");
                }}
                onFocus={() => {
                  controller.handleFocus("skip", focusModality.shouldShowFocusRing());
                }}
                onHoverIn={() => {
                  controller.handleHoverIn("skip");
                }}
                onHoverOut={() => {
                  controller.handleHoverOut("skip");
                }}
                onPress={handleSkip}
                style={{
                  paddingInline: 8,
                  paddingBlock: 6,
                  borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                  borderWidth: 0,
                  outlineStyle: "none",
                  backgroundColor:
                    hoveredBtn === "skip" ? TonalFillResolver.resolve(schemeTokens) : "transparent",
                  boxShadow: focusedBtn === "skip" ? focusRingShadow : undefined,
                  color: schemeTokens.foregroundMuted,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                  transition: !isMotionReduced
                    ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                    : undefined,
                }}
                testId={props.testId !== undefined ? `${props.testId}-skip` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {props.skipLabel ?? "Skip"}
                </TextPrimitive>
              </PressablePrimitive>
              {!isFirst ? (
                <PressablePrimitive
                  onBlur={() => {
                    controller.handleBlur("back");
                  }}
                  onFocus={() => {
                    controller.handleFocus("back", focusModality.shouldShowFocusRing());
                  }}
                  onHoverIn={() => {
                    controller.handleHoverIn("back");
                  }}
                  onHoverOut={() => {
                    controller.handleHoverOut("back");
                  }}
                  onPress={handleBack}
                  style={{
                    paddingInline: 10,
                    paddingBlock: 6,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderSubtle),
                    outlineStyle: "none",
                    backgroundColor:
                      hoveredBtn === "back"
                        ? TonalFillResolver.resolve(schemeTokens)
                        : "transparent",
                    boxShadow: focusedBtn === "back" ? focusRingShadow : undefined,
                    color: schemeTokens.foreground,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                    transition: !isMotionReduced
                      ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-back` : undefined}
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: FontWeightStyleResolver.resolve(
                        config.typography.weights.semibold,
                      ),
                      color: schemeTokens.foreground,
                    }}
                  >
                    {props.backLabel ?? messages.previous}
                  </TextPrimitive>
                </PressablePrimitive>
              ) : null}
              <PressablePrimitive
                onBlur={() => {
                  controller.handleBlur("next");
                }}
                onFocus={() => {
                  controller.handleFocus("next", focusModality.shouldShowFocusRing());
                }}
                onHoverIn={() => {
                  controller.handleHoverIn("next");
                }}
                onHoverOut={() => {
                  controller.handleHoverOut("next");
                }}
                onPress={handleNext}
                ref={nextButtonRef}
                style={{
                  paddingInline: 12,
                  paddingBlock: 6,
                  borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                  borderWidth: 0,
                  outlineStyle: "none",
                  backgroundColor: hoveredBtn === "next" ? toneRamp.step10 : toneRamp.step9,
                  boxShadow: focusedBtn === "next" ? focusRingShadow : undefined,
                  color: toneRamp.onSolid,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                  transition: !isMotionReduced
                    ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                    : undefined,
                }}
                testId={props.testId !== undefined ? `${props.testId}-next` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                    color: toneRamp.onSolid,
                  }}
                >
                  {isLast ? (props.finishLabel ?? "Finish") : (props.nextLabel ?? messages.next)}
                </TextPrimitive>
              </PressablePrimitive>
            </Box>
          </Box>
        </SurfaceFrame>
      </FocusScopePrimitive>
    </Box>
  );

  if (!hasSpotlightTarget) {
    return dialogCard;
  }

  const spotLeft = spotlightRect.x;
  const spotTop = spotlightRect.y;
  const spotWidth = spotlightRect.width;
  const spotHeight = spotlightRect.height;
  const backdropZ = config.layout.zIndex.modal;
  const spotlightTransition = !isMotionReduced
    ? "top var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), left var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), height var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
    : undefined;

  return (
    <PortalPrimitive layer={config.layout.zIndex.modal + 2} visible={presence.isMounted}>
      <Box
        ariaHidden
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: backdropZ,
          animation: spotlightFadeAnimation,
        }}
        testId={props.testId !== undefined ? `${props.testId}-spotlight` : undefined}
      >
        <Box
          style={{
            position: "fixed",
            left: spotLeft,
            top: spotTop,
            width: spotWidth,
            height: spotHeight,
            borderWidth: 2,
            borderStyle: "solid",
            borderColor: toneRamp.step9,
            borderRadius: tokens.radii.md,
            boxShadow: `0 0 0 9999px ${schemeTokens.scrim}`,
            boxSizing: "border-box",
            pointerEvents: "none",
            zIndex: backdropZ + 1,
            transition: spotlightTransition,
          }}
          testId={props.testId !== undefined ? `${props.testId}-ring` : undefined}
        />
      </Box>
      <Box
        style={{
          ...floatingPos.floatingCssVars,
          position: "fixed",
          left: 0,
          top: 0,
          transform: `translate3d(${String(floatingPos.x)}px, ${String(floatingPos.y)}px, 0)`,
          transition: !isMotionReduced
            ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
            : undefined,
          zIndex: config.layout.zIndex.modal + 2,
          display: "inline-flex",
        }}
      >
        {/* Measure inside the fixed wrapper: a fixed child would leave the measured box empty. */}
        <MeasuredView onMeasure={handleCardMeasure} style={{ display: "inline-flex" }}>
          {dialogCard}
        </MeasuredView>
      </Box>
    </PortalPrimitive>
  );
}
