import { useCallback, useEffect, useId, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useMotionTransition, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  MeasuredView,
  PlatformDetectorController,
  PortalPrimitive,
  ScrimCutout,
  useViewport,
} from "@voloux/ui/primitives";
import {
  SurfaceRecipeController,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import { ComponentTokenOverrideResolver, DomInteractionController } from "../../../shared/index.js";
import { PopoverArrowStyleResolver } from "../../popover/index.js";
import { CoachmarkController } from "../controllers/coachmark_controller.js";
import { CoachmarkCard } from "./CoachmarkCard.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { CoachmarkProps } from "../types/coachmark_props.js";
import type { CoachmarkState } from "../types/coachmark_state.js";

export function Coachmark(props: CoachmarkProps): ReactElement | null {
  const { steps, defaultStep = 0, tone = "brand", onStepChange, onFinish, onSkip, testId } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction, reducedTransparency } = useVolouxContext();
  const viewport = useViewport();
  const reducedMotion = useReducedMotion();
  const { springDurationMs, springTransition } = useMotionTransition();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const cardRef = useRef<unknown>(null);
  const nextButtonRef = useRef<unknown>(null);
  const descriptionId = useId();

  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "Coachmark",
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange: props.onOpenChange,
  });
  const presence = usePresence(isOpen, { exitDurationMs: 160, elementRef: cardRef });
  const isPresent = presence.isMounted;
  const isExiting = presence.phase === "exiting";

  const [state, controller] = useMvcController<CoachmarkState, CoachmarkController>(
    () => new CoachmarkController(defaultStep),
  );
  const { targetRect, cardRect, isGliding } = state;

  const isControlled = props.currentStep !== undefined;
  const activeIndex = CoachmarkController.clampStep(
    props.currentStep ?? state.uncontrolledStep,
    steps.length,
  );
  const step = steps[activeIndex];
  // A tour of the page stays above it, also for steps without a target. Without any target the
  // card is part of the page.
  const isTour = steps.some((candidate) => CoachmarkController.hasTarget(candidate));
  const isShown = isPresent && step !== undefined && (!isTour || state.hasLookedForTarget);

  const commitStep = useCallback(
    (nextIndex: number): void => {
      const clamped = controller.commitStep(nextIndex, steps.length, isControlled);
      onStepChange?.(clamped);
    },
    [controller, steps.length, isControlled, onStepChange],
  );

  const handleBack = useCallback((): void => {
    if (activeIndex === 1) {
      // The Back button unmounts on the first step; keep focus inside the dialog.
      DomInteractionController.focusDomElement(nextButtonRef.current);
    }
    commitStep(activeIndex - 1);
  }, [activeIndex, commitStep]);

  const handleNext = useCallback((): void => {
    if (activeIndex < steps.length - 1) {
      commitStep(activeIndex + 1);
    } else if (setOpen(false, "item-press")) {
      onFinish?.();
    }
  }, [activeIndex, commitStep, onFinish, setOpen, steps.length]);

  const handleSkip = useCallback((): void => {
    if (setOpen(false, "close-button")) {
      onSkip?.();
    }
  }, [onSkip, setOpen]);

  const handleKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (setOpen(false, "escape-key")) {
          onSkip?.();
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
      if (!event.defaultPrevented) {
        handleKeyDown(event);
      }
    };
    hostDocument.addEventListener("keydown", onDocumentKeyDown);
    return (): void => {
      hostDocument.removeEventListener("keydown", onDocumentKeyDown);
    };
  }, [handleKeyDown, isOpen]);

  const glideMs = reducedMotion ? 0 : springDurationMs;
  useEffect(() => {
    if (isOpen && isTour) {
      controller.followTarget({ step, stepIndex: activeIndex, viewport, glideMs });
    }
  }, [activeIndex, controller, glideMs, isOpen, isTour, step, viewport]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    return (): void => {
      controller.stopFollowing();
    };
  }, [controller, isOpen]);

  useEffect(() => {
    if (!isPresent) {
      controller.restart(defaultStep);
    }
  }, [controller, defaultStep, isPresent]);

  useEffect(() => {
    if (isOpen && isShown && isTour) {
      DomInteractionController.focusDomElement(nextButtonRef.current);
    }
  }, [isOpen, isShown, isTour]);

  const handleCardMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleCardMeasure(rect);
    },
    [controller],
  );

  const spotlightPadding = step?.spotlightPadding ?? CoachmarkController.DEFAULT_SPOTLIGHT_PADDING;
  const spotlightRect = useMemo(
    () => CoachmarkController.computeSpotlightRect(targetRect, spotlightPadding, viewport),
    [spotlightPadding, targetRect, viewport],
  );
  const floating = useFloatingPosition({
    open: isPresent,
    anchorRect: targetRect === null ? null : spotlightRect,
    floatingRect: cardRect,
    placement: step?.placement ?? "bottom",
    direction,
    offset: CoachmarkController.CARD_GAP,
    padding: CoachmarkController.CARD_GAP,
    coversAnchor: true,
  });

  if (!isShown) {
    return null;
  }

  const radius = ComponentTokenOverrideResolver.resolveRadius(
    tokens,
    "popoverRadius",
    tokens.radii.lg,
  );
  const isAnchored = targetRect !== null;

  let cardAnimation: string | undefined;
  let scrimAnimation: string | undefined;
  if (!reducedMotion) {
    cardAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    scrimAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
  }

  let arrow: ReactElement | null = null;
  if (isAnchored) {
    const { backgroundColor, borderColor, borderWidth } = SurfaceRecipeController.resolve(tokens, {
      scheme,
      tier: "overlay",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      reducedTransparency,
    });
    const arrowSize = 10;
    const { borderStyle, ...arrowPlace } = PopoverArrowStyleResolver.resolve({
      placement: floating.placement,
      arrowX: floating.arrowX,
      arrowY: floating.arrowY,
      floatingWidth: cardRect.width,
      floatingHeight: cardRect.height,
      panelRadius: radius,
      borderWidth,
      size: arrowSize,
    });
    arrow = (
      <Box
        ariaHidden
        style={{
          ...arrowPlace,
          position: "absolute",
          width: arrowSize,
          height: arrowSize,
          boxSizing: "border-box",
          backgroundColor,
          borderColor,
          borderWidth: 0,
          ...borderStyle,
          borderStyle: "solid",
          transform: "rotate(45deg)",
          pointerEvents: "none",
        }}
        testId={testId !== undefined ? `${testId}-arrow` : undefined}
      />
    );
  }

  const dialog = (
    <Box
      ariaDescribedBy={descriptionId}
      ariaLabel={props.ariaLabel ?? step.title}
      ariaModal={isTour}
      dataAttributes={{
        ...presence.dataAttributes,
        ...(isAnchored ? floating.floatingDataAttributes : undefined),
      }}
      id={props.id}
      inert={presence.exitingProps.inert}
      onKeyDown={handleKeyDown}
      ref={cardRef}
      role="dialog"
      style={{
        display: "inline-flex",
        maxWidth: "100%",
        pointerEvents: presence.exitingProps.style?.pointerEvents,
      }}
      tabIndex={-1}
      testId={testId}
    >
      <FocusScopePrimitive
        restoreFocus={isTour}
        style={{ display: "inline-flex", maxWidth: "100%" }}
        trapped={isTour}
      >
        <CoachmarkCard
          activeIndex={activeIndex}
          backLabel={props.backLabel}
          descriptionId={descriptionId}
          finishLabel={props.finishLabel}
          isScrolling={isTour && floating.needsScroll}
          nextButtonRef={nextButtonRef}
          nextLabel={props.nextLabel}
          onBack={handleBack}
          onNext={handleNext}
          onSelectStep={commitStep}
          onSkip={handleSkip}
          radius={radius}
          skipLabel={props.skipLabel}
          step={step}
          steps={steps}
          style={{
            maxHeight: isTour ? floating.maxHeight : undefined,
            transformOrigin: isAnchored ? floating.transformOrigin : undefined,
            ...props.style,
            animation: cardAnimation,
          }}
          testId={testId}
          tone={tone}
        >
          {arrow}
        </CoachmarkCard>
      </FocusScopePrimitive>
    </Box>
  );

  if (!isTour) {
    return dialog;
  }

  const scrimLayer = config.layout.zIndex.modal;
  const isSpotlit = spotlightRect.width > 0 && spotlightRect.height > 0;
  const cardPosition = isAnchored
    ? floating
    : CoachmarkController.computeCenteredPosition(cardRect, viewport);

  return (
    <PortalPrimitive layer={scrimLayer + 2} onRequestClose={handleSkip} visible={isPresent}>
      <Box
        ariaHidden
        style={{
          position: "fixed",
          inset: 0,
          // React Native closes a window with a press beside its content, unless this takes it.
          pointerEvents:
            PlatformDetectorController.getPlatformKind() === "native" ? "auto" : "none",
          zIndex: scrimLayer,
          animation: scrimAnimation,
        }}
        testId={testId !== undefined ? `${testId}-spotlight` : undefined}
      >
        <ScrimCutout
          color={schemeTokens.scrim}
          style={{
            left: spotlightRect.x,
            top: spotlightRect.y,
            width: spotlightRect.width,
            height: spotlightRect.height,
            borderWidth: isSpotlit ? 2 : 0,
            borderStyle: "solid",
            borderColor: schemeTokens.ramps[tone].step9,
            borderRadius: tokens.radii.md,
            boxSizing: "border-box",
            pointerEvents: "none",
            zIndex: scrimLayer + 1,
            transition: isGliding ? springTransition("top", "left", "width", "height") : undefined,
          }}
          testId={testId !== undefined ? `${testId}-ring` : undefined}
        />
      </Box>
      <Box
        style={{
          ...(isAnchored ? floating.floatingCssVars : undefined),
          position: "fixed",
          left: 0,
          top: 0,
          display: "inline-flex",
          maxWidth: `calc(100vw - ${String(CoachmarkController.CARD_GAP * 2)}px)`,
          transform: `translate3d(${String(cardPosition.x)}px, ${String(cardPosition.y)}px, 0)`,
          transition: isGliding ? springTransition("transform") : undefined,
          zIndex: scrimLayer + 2,
        }}
      >
        {/* Measure inside the fixed wrapper: a fixed child would leave the measured box empty. */}
        <MeasuredView
          onMeasure={handleCardMeasure}
          style={{ display: "inline-flex", maxWidth: "100%" }}
        >
          {dialog}
        </MeasuredView>
      </Box>
    </PortalPrimitive>
  );
}
