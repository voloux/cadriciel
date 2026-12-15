import { useCallback, useEffect, useMemo, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/core";
import type { PrimitiveStyle } from "@voloux/primitives";

import type { CoachmarkProps } from "../types/coachmark-props.js";
import type { CoachmarkStep } from "../types/coachmark-step.js";

const DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 320, height: 180 };
const ZERO_RECT: BoundingRect = { x: 0, y: 0, width: 0, height: 0 };
const DEFAULT_SPOTLIGHT_PADDING = 8;

function getHostDocument(): Document | null | undefined {
  return "document" in globalThis ? globalThis.document : undefined;
}

function getHostWindow(): Window | null | undefined {
  return "window" in globalThis ? globalThis.window : undefined;
}

function hasBoundingRect(
  node: unknown,
): node is {
  readonly getBoundingClientRect: () => {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
} {
  return (
    typeof node === "object" &&
    node !== null &&
    "getBoundingClientRect" in node &&
    typeof node.getBoundingClientRect === "function"
  );
}

function hasScrollIntoView(
  node: unknown,
): node is {
  readonly scrollIntoView: (options?: {
    readonly behavior?: "auto" | "smooth";
    readonly block?: "center" | "nearest" | "start" | "end";
  }) => void;
} {
  return (
    typeof node === "object" &&
    node !== null &&
    "scrollIntoView" in node &&
    typeof node.scrollIntoView === "function"
  );
}

function resolveStepTarget(step: CoachmarkStep | undefined): unknown {
  if (step === undefined) {
    return null;
  }
  if (step.targetRef !== undefined && step.targetRef.current !== null) {
    return step.targetRef.current;
  }
  if (step.targetSelector !== undefined && step.targetSelector.length > 0) {
    const doc = getHostDocument();
    if (doc !== undefined && doc !== null) {
      try {
        return doc.querySelector(step.targetSelector);
      } catch {
        return null;
      }
    }
  }
  return null;
}

function readElementRect(node: unknown): BoundingRect | null {
  if (!hasBoundingRect(node)) {
    return null;
  }
  const rect = node.getBoundingClientRect();
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
}

export function Coachmark(props: CoachmarkProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const presence = usePresence(props.open, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const [uncontrolledStep, setUncontrolledStep] = useState(props.defaultStep ?? 0);
  const [targetRect, setTargetRect] = useState<BoundingRect | null>(null);
  const [cardRect, setCardRect] = useState<BoundingRect>(DEFAULT_FLOATING_RECT);

  const isControlled = props.currentStep !== undefined;
  const maxStepIndex = Math.max(0, props.steps.length - 1);
  const rawStep = isControlled ? props.currentStep : uncontrolledStep;
  const activeIndex = Math.min(maxStepIndex, Math.max(0, rawStep));
  const currentStepObj = props.steps[activeIndex];

  const { onStepChange, onFinish, onSkip } = props;

  const commitStep = useCallback(
    (nextIndex: number): void => {
      const clamped = Math.min(maxStepIndex, Math.max(0, nextIndex));
      if (!isControlled) {
        setUncontrolledStep(clamped);
      }
      if (onStepChange !== undefined) {
        onStepChange(clamped);
      }
    },
    [maxStepIndex, isControlled, onStepChange],
  );

  const handleBack = useCallback((): void => {
    if (activeIndex > 0) {
      commitStep(activeIndex - 1);
    }
  }, [activeIndex, commitStep]);

  const handleNext = useCallback((): void => {
    if (activeIndex >= maxStepIndex) {
      if (onFinish !== undefined) {
        onFinish();
      }
      return;
    }
    commitStep(activeIndex + 1);
  }, [activeIndex, maxStepIndex, onFinish, commitStep]);

  const handleSkip = useCallback((): void => {
    if (onSkip !== undefined) {
      onSkip();
    }
  }, [onSkip]);

  const handleKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleSkip();
      }
    },
    [handleSkip],
  );

  useEffect(() => {
    const hostDocument = getHostDocument();
    if (!props.open || hostDocument === undefined || hostDocument === null) {
      return undefined;
    }
    const onDocumentKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        handleSkip();
      }
    };
    hostDocument.addEventListener("keydown", onDocumentKeyDown);
    return (): void => {
      hostDocument.removeEventListener("keydown", onDocumentKeyDown);
    };
  }, [props.open, handleSkip]);

  const targetRef = currentStepObj?.targetRef;
  const targetSelector = currentStepObj?.targetSelector;

  useEffect(() => {
    const syncTargetRect = (): void => {
      if (!props.open) {
        setTargetRect(null);
        return;
      }
      const el = resolveStepTarget(currentStepObj);
      if (el === null || el === undefined) {
        setTargetRect(null);
        return;
      }
      setTargetRect(readElementRect(el));
    };

    if (props.open) {
      const targetEl = resolveStepTarget(currentStepObj);
      if (hasScrollIntoView(targetEl)) {
        try {
          targetEl.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
        } catch {
          // Ignore scrollIntoView errors in non-browser test environments.
        }
      }
    }

    syncTargetRect();

    const win = getHostWindow();
    if (!props.open || win === undefined || win === null) {
      return undefined;
    }
    win.addEventListener("resize", syncTargetRect);
    win.addEventListener("scroll", syncTargetRect, true);
    return (): void => {
      win.removeEventListener("resize", syncTargetRect);
      win.removeEventListener("scroll", syncTargetRect, true);
    };
  }, [props.open, currentStepObj, targetRef, targetSelector, activeIndex, reducedMotion]);

  const handleCardMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0 && rect.height > 0) {
      setCardRect(rect);
    }
  }, []);

  const spotlightPad = currentStepObj?.spotlightPadding ?? DEFAULT_SPOTLIGHT_PADDING;
  const spotlightRect = useMemo((): BoundingRect => {
    if (targetRect === null) {
      return ZERO_RECT;
    }
    return {
      x: Math.max(0, targetRect.x - spotlightPad),
      y: Math.max(0, targetRect.y - spotlightPad),
      width: Math.max(0, targetRect.width + spotlightPad * 2),
      height: Math.max(0, targetRect.height + spotlightPad * 2),
    };
  }, [targetRect, spotlightPad]);

  const floatingPos = useFloatingPosition({
    open: props.open && targetRect !== null,
    anchorRect: spotlightRect,
    floatingRect: cardRect,
    placement: currentStepObj?.placement ?? "bottom",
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

  const dialogCard = (
    <Box
      ariaLabel={props.ariaLabel ?? current.title}
      ariaModal={hasSpotlightTarget}
      id={props.id}
      onKeyDown={handleKeyDown}
      role="dialog"
      style={
        hasSpotlightTarget
          ? {
              position: "fixed",
              left: 0,
              top: 0,
              transform: `translate3d(${String(floatingPos.x)}px, ${String(floatingPos.y)}px, 0)`,
              transition: !isMotionReduced
                ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                : undefined,
              zIndex: config.layout.zIndex.modal + 2,
              display: "inline-flex",
            }
          : { display: "inline-flex" }
      }
      tabIndex={-1}
      testId={props.testId}
    >
      <SurfaceFrame
        as="div"
        emphasis="soft"
        radius={tokens.radii.lg}
        style={{ ...frameStyle, animation: cardAnimation }}
        tier="overlay"
        tone={tone}
      >
        {current.targetLabel !== undefined && current.targetLabel.length > 0 ? (
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: toneRamp.step11,
            }}
            testId={props.testId !== undefined ? `${props.testId}-target` : undefined}
          >
            {current.targetLabel}
          </TextPrimitive>
        ) : null}

        <Box style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
              fontSize: tokens.typography.md.fontSize,
              lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.foreground,
            }}
          >
            {current.title}
          </TextPrimitive>
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              color: schemeTokens.foregroundMuted,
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
              const stepKey = step.id ?? `coachmark-step-${step.title}`;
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
              onPress={handleSkip}
              style={{
                paddingInline: 8,
                paddingBlock: 6,
                borderWidth: 0,
                backgroundColor: "transparent",
                color: schemeTokens.foregroundMuted,
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
              }}
              testId={props.testId !== undefined ? `${props.testId}-skip` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.sans.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.medium),
                  color: schemeTokens.foregroundMuted,
                }}
              >
                {props.skipLabel ?? "Skip"}
              </TextPrimitive>
            </PressablePrimitive>
            {!isFirst ? (
              <PressablePrimitive
                onPress={handleBack}
                style={{
                  paddingInline: 10,
                  paddingBlock: 6,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: toneRamp.step7,
                  backgroundColor: "transparent",
                  color: schemeTokens.foreground,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                }}
                testId={props.testId !== undefined ? `${props.testId}-back` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: schemeTokens.foreground,
                  }}
                >
                  {props.backLabel ?? "Back"}
                </TextPrimitive>
              </PressablePrimitive>
            ) : null}
            <PressablePrimitive
              onPress={handleNext}
              style={{
                paddingInline: 12,
                paddingBlock: 6,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor: toneRamp.step9,
                color: toneRamp.onSolid,
                fontSize: tokens.typography.xs.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
              }}
              testId={props.testId !== undefined ? `${props.testId}-next` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.sans.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: toneRamp.onSolid,
                }}
              >
                {isLast ? (props.finishLabel ?? "Finish") : (props.nextLabel ?? "Next")}
              </TextPrimitive>
            </PressablePrimitive>
          </Box>
        </Box>
      </SurfaceFrame>
    </Box>
  );

  if (!hasSpotlightTarget) {
    return dialogCard;
  }

  const spotLeft = spotlightRect.x;
  const spotTop = spotlightRect.y;
  const spotWidth = spotlightRect.width;
  const spotHeight = spotlightRect.height;
  const spotRight = spotLeft + spotWidth;
  const spotBottom = spotTop + spotHeight;
  const backdropZ = config.layout.zIndex.modal;
  const spotlightTransition = !isMotionReduced
    ? "top var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), left var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), height var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
    : undefined;

  return (
    <PortalPrimitive visible={presence.isMounted}>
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
            top: 0,
            left: 0,
            right: 0,
            height: spotTop,
            backgroundColor: schemeTokens.scrim,
            pointerEvents: "auto",
            transition: spotlightTransition,
          }}
        />
        <Box
          style={{
            position: "fixed",
            top: spotBottom,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: schemeTokens.scrim,
            pointerEvents: "auto",
            transition: spotlightTransition,
          }}
        />
        <Box
          style={{
            position: "fixed",
            top: spotTop,
            left: 0,
            width: spotLeft,
            height: spotHeight,
            backgroundColor: schemeTokens.scrim,
            pointerEvents: "auto",
            transition: spotlightTransition,
          }}
        />
        <Box
          style={{
            position: "fixed",
            top: spotTop,
            left: spotRight,
            right: 0,
            height: spotHeight,
            backgroundColor: schemeTokens.scrim,
            pointerEvents: "auto",
            transition: spotlightTransition,
          }}
        />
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
            boxSizing: "border-box",
            pointerEvents: "none",
            zIndex: backdropZ + 1,
            transition: spotlightTransition,
          }}
          testId={props.testId !== undefined ? `${props.testId}-ring` : undefined}
        >
          {!isMotionReduced ? (
            <Box
              ariaHidden
              style={{
                position: "absolute",
                inset: -4,
                borderWidth: 2,
                borderStyle: "solid",
                borderColor: toneRamp.step8,
                borderRadius: tokens.radii.md,
                pointerEvents: "none",
                animation: "vx-pulse-ring 2s cubic-bezier(0.22, 1, 0.36, 1) infinite",
              }}
            />
          ) : null}
        </Box>
      </Box>
      <MeasuredView onMeasure={handleCardMeasure}>{dialogCard}</MeasuredView>
    </PortalPrimitive>
  );
}
