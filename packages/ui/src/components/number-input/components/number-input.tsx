import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextInputPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useScrubDrag } from "../../../hooks/use-scrub-drag.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { mergeDescribedBy } from "../../form-field/utils/merge-described-by.js";
import { clampNumericValue } from "../utils/clamp-numeric-value.js";
import { parseNumericDraft } from "../utils/parse-numeric-draft.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { NumberInputProps } from "../types/number-input-props.js";

interface AttributeTarget {
  readonly setAttribute: (name: string, value: string) => void;
  readonly removeAttribute: (name: string) => void;
}

function isAttributeTarget(value: unknown): value is AttributeTarget {
  return (
    typeof value === "object" &&
    value !== null &&
    "setAttribute" in value &&
    typeof value.setAttribute === "function" &&
    "removeAttribute" in value &&
    typeof value.removeAttribute === "function"
  );
}

function deriveNumberInputState(
  disabled: boolean,
  invalid: boolean,
  focused: boolean,
  hovered: boolean,
): SurfaceInteractionState {
  if (disabled) {
    return "disabled";
  }
  if (focused) {
    return "focus";
  }
  if (invalid) {
    return "invalid";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

function formatNumberDisplay(value: number, precision: number | undefined): string {
  if (precision !== undefined && precision >= 0) {
    return value.toFixed(precision);
  }
  return String(value);
}

function toScrubEvent(event: {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?: unknown;
}): {
  readonly pointerId: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly shiftKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly currentTarget?: unknown;
} {
  return {
    pointerId: event.pointerId ?? 1,
    clientX: event.clientX,
    clientY: event.clientY,
    shiftKey: "shiftKey" in event && event.shiftKey === true,
    altKey: "altKey" in event && event.altKey === true,
    currentTarget: event.currentTarget,
  };
}

export function NumberInput(props: NumberInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.value !== undefined;
  const initialNumber = clampNumericValue(
    props.value ?? props.defaultValue ?? props.min ?? 0,
    props.min,
    props.max,
    props.precision,
  );
  const [uncontrolledValue, setUncontrolledValue] = useState(initialNumber);
  const [draftText, setDraftText] = useState<string | undefined>(undefined);
  const [focused, setFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const [hovered, setHovered] = useState(false);
  const [decHovered, setDecHovered] = useState(false);
  const [decFocused, setDecFocused] = useState(false);
  const [decPressed, setDecPressed] = useState(false);
  const [incHovered, setIncHovered] = useState(false);
  const [incFocused, setIncFocused] = useState(false);
  const [incPressed, setIncPressed] = useState(false);
  const [boundaryShaking, setBoundaryShaking] = useState(false);
  const [rollDirection, setRollDirection] = useState<"up" | "down" | null>(null);
  const inputNodeRef = useRef<unknown>(null);
  const holdStartedRef = useRef(false);
  const tactile = useTactileFeedback();

  const currentNumber = isControlled ? (props.value ?? 0) : uncontrolledValue;
  const step = props.step ?? 1;
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  let inputRadius = tokens.radii.md;
  if (config.defaults.input.shape === "pill") {
    inputRadius = tokens.radii.full;
  } else if (config.defaults.input.shape === "sharp") {
    inputRadius = 0;
  }
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const inputId = props.id ?? formField?.fieldId ?? `vx-number-input-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.4);
  const stepperButtonSize = Math.round((tokens.spacing["3.5"] ?? 14) * 2);

  const { min, max, precision, onChange, onFocus, onBlur, ref: forwardedRef } = props;

  const assignInputRef = useCallback(
    (node: unknown): void => {
      inputNodeRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  useEffect(() => {
    const node = inputNodeRef.current;
    if (!isAttributeTarget(node)) {
      return;
    }
    node.setAttribute("aria-valuenow", String(currentNumber));
    if (min !== undefined) {
      node.setAttribute("aria-valuemin", String(min));
    } else {
      node.removeAttribute("aria-valuemin");
    }
    if (max !== undefined) {
      node.setAttribute("aria-valuemax", String(max));
    } else {
      node.removeAttribute("aria-valuemax");
    }
  }, [currentNumber, min, max]);

  useEffect(() => {
    if (!boundaryShaking) {
      return undefined;
    }
    const scale = Math.max(0, config.motion.durationScale);
    const clearMs = Math.max(50, Math.round(340 * scale));
    const timer = setTimeout(() => {
      setBoundaryShaking(false);
    }, clearMs);
    return (): void => {
      clearTimeout(timer);
    };
  }, [boundaryShaking, config.motion.durationScale]);

  useEffect(() => {
    if (rollDirection === null) {
      return undefined;
    }
    const scale = Math.max(0, config.motion.durationScale);
    const clearMs = Math.max(50, Math.round(200 * scale));
    const timer = setTimeout(() => {
      setRollDirection(null);
    }, clearMs);
    return (): void => {
      clearTimeout(timer);
    };
  }, [rollDirection, config.motion.durationScale]);

  const commitValue = useCallback(
    (nextRaw: number): void => {
      const clamped = clampNumericValue(nextRaw, min, max, precision);
      if (!isControlled) {
        setUncontrolledValue(clamped);
      }
      setDraftText(undefined);
      if (onChange !== undefined) {
        onChange(clamped);
      }
    },
    [min, max, precision, isControlled, onChange],
  );

  const scrubEnabled =
    props.scrubbable !== false &&
    !isDisabled &&
    !isReadOnly &&
    config.interaction.scrubbing.enabled;

  const scrub = useScrubDrag({
    axis: "horizontal",
    value: currentNumber,
    min,
    max,
    step,
    enabled: props.scrubbable !== false && !isDisabled && !isReadOnly,
    onValueChange: commitValue,
  });

  const { stopHoldRepeat } = scrub;
  const coarseMultiplier = config.interaction.scrubbing.coarseMultiplier;

  // Once a limit is reached the stepper becomes disabled and never reports the release,
  // so a held press must end here or it keeps firing boundary feedback indefinitely.
  const endHoldAtLimit = useCallback((): void => {
    stopHoldRepeat();
    setDecPressed(false);
    setIncPressed(false);
  }, [stopHoldRepeat]);

  const handleStep = useCallback(
    (direction: 1 | -1, multiplier: number): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      const nextRaw = currentNumber + direction * step * multiplier;
      const clamped = clampNumericValue(nextRaw, min, max, precision);
      if (clamped === currentNumber) {
        endHoldAtLimit();
        tactile.trigger("boundary");
        if (!reducedMotion) {
          setBoundaryShaking(true);
        }
        return;
      }
      if ((min !== undefined && clamped <= min) || (max !== undefined && clamped >= max)) {
        endHoldAtLimit();
        tactile.trigger("boundary");
      } else {
        tactile.trigger("selection");
      }
      if (!reducedMotion && config.motion.durationScale > 0) {
        setRollDirection(direction === 1 ? "up" : "down");
      }
      commitValue(nextRaw);
    },
    [
      isDisabled,
      isReadOnly,
      commitValue,
      currentNumber,
      step,
      min,
      max,
      precision,
      reducedMotion,
      config.motion.durationScale,
      tactile,
      endHoldAtLimit,
    ],
  );

  const handleStepRef = useRef(handleStep);
  useEffect(() => {
    handleStepRef.current = handleStep;
  }, [handleStep]);

  const handleWheel = useCallback(
    (event: {
      readonly deltaY: number;
      readonly shiftKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      if (!focused || isDisabled || isReadOnly || event.deltaY === 0) {
        return;
      }
      event.preventDefault();
      handleStep(event.deltaY < 0 ? 1 : -1, event.shiftKey ? coarseMultiplier : 1);
    },
    [focused, handleStep, isDisabled, isReadOnly, coarseMultiplier],
  );

  const handleChangeText = useCallback(
    (nextText: string): void => {
      setDraftText(nextText);
      const parsed = parseNumericDraft(nextText);
      if (parsed !== null) {
        if (!isControlled) {
          setUncontrolledValue(parsed);
        }
        if (onChange !== undefined) {
          onChange(parsed);
        }
      }
    },
    [isControlled, onChange],
  );

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly shiftKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        handleStep(1, event.shiftKey ? coarseMultiplier : 1);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        handleStep(-1, event.shiftKey ? coarseMultiplier : 1);
        return;
      }
      if (event.key === "PageUp") {
        event.preventDefault();
        handleStep(1, coarseMultiplier);
        return;
      }
      if (event.key === "PageDown") {
        event.preventDefault();
        handleStep(-1, coarseMultiplier);
        return;
      }
      if (event.key === "Home" && min !== undefined) {
        event.preventDefault();
        tactile.trigger("boundary");
        commitValue(min);
        return;
      }
      if (event.key === "End" && max !== undefined) {
        event.preventDefault();
        tactile.trigger("boundary");
        commitValue(max);
      }
    },
    [commitValue, handleStep, isDisabled, isReadOnly, max, min, tactile, coarseMultiplier],
  );

  const handleFocus = useCallback((): void => {
    setFocused(true);
    if (onFocus !== undefined) {
      onFocus();
    }
  }, [onFocus]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    if (draftText !== undefined) {
      const parsed = parseNumericDraft(draftText);
      if (parsed !== null) {
        commitValue(parsed);
      } else {
        setDraftText(undefined);
      }
    } else {
      const clamped = clampNumericValue(currentNumber, min, max, precision);
      if (clamped !== currentNumber) {
        commitValue(clamped);
      }
    }
    if (onBlur !== undefined) {
      onBlur();
    }
  }, [draftText, commitValue, currentNumber, min, max, precision, onBlur]);

  const handlePointerEnter = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
  }, []);

  const surfaceState = deriveNumberInputState(isDisabled, isInvalid, focused, hovered);
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const boundaryShakeMs = Math.max(50, Math.round(320 * Math.max(0, config.motion.durationScale)));
  const activeShake =
    shakeAnimation ??
    (boundaryShaking && !reducedMotion && config.motion.durationScale > 0
      ? `vx-shake ${String(boundaryShakeMs)}ms var(--vx-motion-ease-standard)`
      : undefined);
  let rollAnimation: string | undefined;
  if (!reducedMotion && rollDirection === "up") {
    rollAnimation =
      "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  } else if (!reducedMotion && rollDirection === "down") {
    rollAnimation =
      "vx-slide-down var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }
  const displayValue = draftText ?? formatNumberDisplay(currentNumber, precision);
  const canDecrement = !isDisabled && !isReadOnly && (min === undefined || currentNumber > min);
  const canIncrement = !isDisabled && !isReadOnly && (max === undefined || currentNumber < max);

  const decPressMotion = usePressMotion({
    pressed: decPressed,
    hovered: decHovered,
    disabled: !canDecrement,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const incPressMotion = usePressMotion({
    pressed: incPressed,
    hovered: incHovered,
    disabled: !canIncrement,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = { display: "inline-flex", width: "100%", boxSizing: "border-box" };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  return (
    <Box
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onWheel={handleWheel}
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      <SurfaceFrame
        emphasis={emphasis}
        focused={focused}
        invalid={isInvalid}
        radius={inputRadius}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline: tokens.spacing["1.5"] ?? 6,
          gap: tokens.spacing["1"] ?? 4,
          width: "100%",
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          fontVariantNumeric: "tabular-nums",
          animation: activeShake,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <MotionView
          durationScale={config.motion.durationScale}
          opacity={decPressMotion.opacity}
          reducedMotion={config.motion.reducedMotion}
          scale={decPressMotion.scale}
          style={{ display: "inline-flex", flexShrink: 0 }}
          tier="micro"
        >
          <PressablePrimitive
            ariaLabel="Decrement"
            disabled={!canDecrement}
            onBlur={() => {
              setDecFocused(false);
              setDecPressed(false);
              scrub.stopHoldRepeat();
            }}
            onFocus={() => {
              setDecFocused(shouldShowFocusRing());
            }}
            onHoverIn={() => {
              if (canDecrement) {
                setDecHovered(true);
              }
            }}
            onHoverOut={() => {
              setDecHovered(false);
              setDecPressed(false);
              scrub.stopHoldRepeat();
            }}
            onKeyDown={() => {
              holdStartedRef.current = false;
            }}
            onPress={() => {
              if (holdStartedRef.current) {
                holdStartedRef.current = false;
                return;
              }
              handleStep(-1, 1);
            }}
            onPressIn={() => {
              if (canDecrement) {
                setDecPressed(true);
                if (scrubEnabled) {
                  holdStartedRef.current = true;
                  scrub.startHoldRepeat(() => {
                    handleStepRef.current(-1, 1);
                  });
                }
              }
            }}
            onPressOut={() => {
              setDecPressed(false);
              scrub.stopHoldRepeat();
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: stepperButtonSize,
              height: stepperButtonSize,
              borderWidth: 0,
              borderRadius: tokens.radii.sm,
              backgroundColor:
                decHovered && canDecrement ? schemeTokens.ramps.neutral.step3 : "transparent",
              color: canDecrement ? schemeTokens.foreground : schemeTokens.foregroundMuted,
              boxShadow: decFocused
                ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                : undefined,
              outline: "none",
              opacity: canDecrement ? 1 : 0.4,
              cursor: canDecrement ? "pointer" : "not-allowed",
              flexShrink: 0,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-decrement` : undefined}
            type="button"
          >
            <Icon name="dash-lg" size={14} />
          </PressablePrimitive>
        </MotionView>

        {scrubEnabled ? (
          <Box
            ariaHidden
            onLostPointerCapture={(event) => {
              scrub.handlers.onLostPointerCapture(toScrubEvent(event));
            }}
            onPointerCancel={(event) => {
              scrub.handlers.onPointerCancel(toScrubEvent(event));
            }}
            onPointerDown={(event) => {
              event.preventDefault();
              scrub.handlers.onPointerDown(toScrubEvent(event));
            }}
            onPointerMove={(event) => {
              scrub.handlers.onPointerMove(toScrubEvent(event));
            }}
            onPointerUp={(event) => {
              scrub.handlers.onPointerUp(toScrubEvent(event));
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              paddingInline: 4,
              height: stepperButtonSize,
              cursor: "ew-resize",
              touchAction: "none",
              userSelect: "none",
              flexShrink: 0,
              opacity: scrub.isScrubbing ? 1 : 0.55,
            }}
            testId={props.testId !== undefined ? `${props.testId}-scrub` : undefined}
          >
            <Box
              style={{
                width: 2,
                height: 10,
                borderRadius: 1,
                backgroundColor: scrub.isScrubbing
                  ? schemeTokens.ramps.brand.step9
                  : schemeTokens.foregroundMuted,
              }}
            />
            <Box
              style={{
                width: 2,
                height: 10,
                borderRadius: 1,
                backgroundColor: scrub.isScrubbing
                  ? schemeTokens.ramps.brand.step9
                  : schemeTokens.foregroundMuted,
              }}
            />
          </Box>
        ) : null}

        <Box style={{ flexGrow: 1, minWidth: 0, overflow: "hidden" }}>
          <TextInputPrimitive
            ariaDescribedBy={describedBy}
            ariaInvalid={isInvalid ? true : undefined}
            ariaLabel={props.ariaLabel}
            ariaRequired={isRequired ? true : undefined}
            disabled={isDisabled}
            id={inputId}
            inputMode={precision === 0 ? "numeric" : "decimal"}
            inputType="text"
            name={props.name}
            onBlur={handleBlur}
            onChangeText={handleChangeText}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            placeholder={props.placeholder}
            readOnly={isReadOnly}
            ref={assignInputRef}
            role="spinbutton"
            style={{
              width: "100%",
              minWidth: 0,
              borderWidth: 0,
              outline: "none",
              backgroundColor: "transparent",
              color: schemeTokens.foreground,
              fontFamily,
              fontSize: inputFontSize,
              lineHeight: `${String(inputLineHeight)}px`,
              fontVariantNumeric: "tabular-nums",
              textAlign: "center",
              padding: 0,
              boxSizing: "border-box",
              animation: rollAnimation,
            }}
            testId={props.testId}
            value={displayValue}
          />
        </Box>

        <MotionView
          durationScale={config.motion.durationScale}
          opacity={incPressMotion.opacity}
          reducedMotion={config.motion.reducedMotion}
          scale={incPressMotion.scale}
          style={{ display: "inline-flex", flexShrink: 0 }}
          tier="micro"
        >
          <PressablePrimitive
            ariaLabel="Increment"
            disabled={!canIncrement}
            onBlur={() => {
              setIncFocused(false);
              setIncPressed(false);
              scrub.stopHoldRepeat();
            }}
            onFocus={() => {
              setIncFocused(shouldShowFocusRing());
            }}
            onHoverIn={() => {
              if (canIncrement) {
                setIncHovered(true);
              }
            }}
            onHoverOut={() => {
              setIncHovered(false);
              setIncPressed(false);
              scrub.stopHoldRepeat();
            }}
            onKeyDown={() => {
              holdStartedRef.current = false;
            }}
            onPress={() => {
              if (holdStartedRef.current) {
                holdStartedRef.current = false;
                return;
              }
              handleStep(1, 1);
            }}
            onPressIn={() => {
              if (canIncrement) {
                setIncPressed(true);
                if (scrubEnabled) {
                  holdStartedRef.current = true;
                  scrub.startHoldRepeat(() => {
                    handleStepRef.current(1, 1);
                  });
                }
              }
            }}
            onPressOut={() => {
              setIncPressed(false);
              scrub.stopHoldRepeat();
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: stepperButtonSize,
              height: stepperButtonSize,
              borderWidth: 0,
              borderRadius: tokens.radii.sm,
              backgroundColor:
                incHovered && canIncrement ? schemeTokens.ramps.neutral.step3 : "transparent",
              color: canIncrement ? schemeTokens.foreground : schemeTokens.foregroundMuted,
              boxShadow: incFocused
                ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                : undefined,
              outline: "none",
              opacity: canIncrement ? 1 : 0.4,
              cursor: canIncrement ? "pointer" : "not-allowed",
              flexShrink: 0,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-increment` : undefined}
            type="button"
          >
            <Icon name="plus-lg" size={14} />
          </PressablePrimitive>
        </MotionView>
      </SurfaceFrame>
    </Box>
  );
}
