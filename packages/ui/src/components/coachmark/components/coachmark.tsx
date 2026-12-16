import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  MeasuredView,
  PortalPrimitive,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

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
  const [hoveredBtn, setHoveredBtn] = useState<"skip" | "back" | "next" | null>(null);
  const [focusedBtn, setFocusedBtn] = useState<"skip" | "back" | "next" | null>(null);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const descriptionId = useId();
  const nextButtonRef = useRef<unknown>(null);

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
      if (activeIndex === 1) {
        // The Back button unmounts on the first step; keep focus inside the dialog.
        focusDomElement(nextButtonRef.current);
      }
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

  const isPresenceMounted = presence.isMounted;

  useEffect(() => {
    const syncTargetRect = (): void => {
      if (!props.open) {
        // Keep the last rect while the exit animation runs so the card stays anchored in its
        // portal; only forget it once the coachmark has unmounted.
        if (!isPresenceMounted) {
          setTargetRect(null);
        }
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
  }, [
    props.open,
    isPresenceMounted,
    currentStepObj,
    targetRef,
    targetSelector,
    activeIndex,
    reducedMotion,
  ]);

  const hasTargetRect = targetRect !== null;

  useEffect(() => {
    // The spotlight variant is modal: move focus into it once it is mounted in its portal.
    if (props.open && hasTargetRect) {
      focusDomElement(nextButtonRef.current);
    }
  }, [props.open, hasTargetRect]);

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
    open: isPresenceMounted && targetRect !== null,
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

  const caretSide = floatingPos.placement.split("-")[0];
  let caretStyle: PrimitiveStyle | null = null;
  if (hasSpotlightTarget) {
    const baseCaret: PrimitiveStyle = {
      position: "absolute",
      width: 10,
      height: 10,
      backgroundColor: schemeTokens.ramps.neutral.step2,
      borderColor: schemeTokens.borderSubtle,
      borderStyle: "solid",
      borderWidth: 0,
      transform: "rotate(45deg)",
      pointerEvents: "none",
    };
    if (caretSide === "top") {
      caretStyle = {
        ...baseCaret,
        bottom: -5,
        left: "50%",
        marginLeft: -5,
        borderBottomWidth: 1,
        borderRightWidth: 1,
      };
    } else if (caretSide === "left") {
      caretStyle = {
        ...baseCaret,
        right: -5,
        top: "50%",
        marginTop: -5,
        borderTopWidth: 1,
        borderRightWidth: 1,
      };
    } else if (caretSide === "right") {
      caretStyle = {
        ...baseCaret,
        left: -5,
        top: "50%",
        marginTop: -5,
        borderBottomWidth: 1,
        borderLeftWidth: 1,
      };
    } else {
      caretStyle = {
        ...baseCaret,
        top: -5,
        left: "50%",
        marginLeft: -5,
        borderTopWidth: 1,
        borderLeftWidth: 1,
      };
    }
  }

  const dialogCard = (
    <Box
      ariaDescribedBy={descriptionId}
      ariaLabel={props.ariaLabel ?? current.title}
      ariaModal={hasSpotlightTarget}
      id={props.id}
      onKeyDown={handleKeyDown}
      role="dialog"
      style={{ display: "inline-flex" }}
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
          radius={tokens.radii.lg}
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
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
                fontWeight: resolveFontWeight(config.typography.weights.medium),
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
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
              id={descriptionId}
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                  setFocusedBtn((prev) => (prev === "skip" ? null : prev));
                }}
                onFocus={() => {
                  setFocusedBtn(focusModality.shouldShowFocusRing() ? "skip" : null);
                }}
                onHoverIn={() => {
                  setHoveredBtn("skip");
                }}
                onHoverOut={() => {
                  setHoveredBtn((prev) => (prev === "skip" ? null : prev));
                }}
                onPress={handleSkip}
                style={{
                  paddingInline: 8,
                  paddingBlock: 6,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  outlineStyle: "none",
                  backgroundColor:
                    hoveredBtn === "skip" ? schemeTokens.ramps.neutral.step3 : "transparent",
                  boxShadow: focusedBtn === "skip" ? focusRingShadow : undefined,
                  color: schemeTokens.foregroundMuted,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.medium),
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
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {props.skipLabel ?? "Skip"}
                </TextPrimitive>
              </PressablePrimitive>
              {!isFirst ? (
                <PressablePrimitive
                  onBlur={() => {
                    setFocusedBtn((prev) => (prev === "back" ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedBtn(focusModality.shouldShowFocusRing() ? "back" : null);
                  }}
                  onHoverIn={() => {
                    setHoveredBtn("back");
                  }}
                  onHoverOut={() => {
                    setHoveredBtn((prev) => (prev === "back" ? null : prev));
                  }}
                  onPress={handleBack}
                  style={{
                    paddingInline: 10,
                    paddingBlock: 6,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: schemeTokens.borderSubtle,
                    outlineStyle: "none",
                    backgroundColor:
                      hoveredBtn === "back" ? schemeTokens.ramps.neutral.step3 : "transparent",
                    boxShadow: focusedBtn === "back" ? focusRingShadow : undefined,
                    color: schemeTokens.foreground,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
                      fontWeight: resolveFontWeight(config.typography.weights.semibold),
                      color: schemeTokens.foreground,
                    }}
                  >
                    {props.backLabel ?? "Back"}
                  </TextPrimitive>
                </PressablePrimitive>
              ) : null}
              <PressablePrimitive
                onBlur={() => {
                  setFocusedBtn((prev) => (prev === "next" ? null : prev));
                }}
                onFocus={() => {
                  setFocusedBtn(focusModality.shouldShowFocusRing() ? "next" : null);
                }}
                onHoverIn={() => {
                  setHoveredBtn("next");
                }}
                onHoverOut={() => {
                  setHoveredBtn((prev) => (prev === "next" ? null : prev));
                }}
                onPress={handleNext}
                ref={nextButtonRef}
                style={{
                  paddingInline: 12,
                  paddingBlock: 6,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  outlineStyle: "none",
                  backgroundColor: hoveredBtn === "next" ? toneRamp.step10 : toneRamp.step9,
                  boxShadow: focusedBtn === "next" ? focusRingShadow : undefined,
                  color: toneRamp.onSolid,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
