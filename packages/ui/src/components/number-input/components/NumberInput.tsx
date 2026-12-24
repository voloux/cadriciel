import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextInputPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useScrubDrag } from "../../../hooks/use-scrub-drag/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ButtonRadiusResolver,
  InputSurfaceStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { FormFieldContext, mergeDescribedBy } from "../../form-field/index.js";
import { NumberInputController } from "../controllers/number_input_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { NumberInputProps } from "../types/number_input_props.js";
import type { NumberInputState } from "../types/number_input_state.js";

export function NumberInput(props: NumberInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { locale: i18nLocale, messages } = useVolouxMessages();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const activeLocale = props.locale ?? i18nLocale;

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.value !== undefined;
  const step = props.step ?? 1;
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  const inputRadius = InputSurfaceStyleResolver.resolveRadius(
    tokens,
    props.shape ?? config.defaults.input.shape,
    false,
    props.shape !== undefined,
  );
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const inputId = props.id ?? formField?.fieldId ?? `vx-number-input-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);

  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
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

  const [state, controller] = useMvcController<NumberInputState, NumberInputController>(
    () =>
      new NumberInputController(
        props.value ?? props.defaultValue ?? props.min ?? 0,
        props.min,
        props.max,
        step,
        props.precision,
        isControlled,
      ),
    (instance) => {
      instance.setLocale(activeLocale);
      instance.syncOptions({
        controlled: isControlled,
        value: props.value,
        min: props.min,
        max: props.max,
        step,
        precision: props.precision,
        disabled: isDisabled,
        readOnly: isReadOnly,
        invalid: isInvalid,
        onChange: props.onChange,
        onFocus: props.onFocus,
        onBlur: props.onBlur,
      });
    },
  );

  const currentNumber = state.value;
  const { focused } = state;

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.4);
  const stepperButtonSize = Math.round((tokens.spacing["3.5"] ?? 14) * 2);

  const { min, max, precision, ref: forwardedRef } = props;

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
    NumberInputController.syncSpinbuttonAriaAttributes(
      inputNodeRef.current,
      currentNumber,
      min,
      max,
    );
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
      const committed = controller.commitValue(nextRaw);
      formField?.notifyChange(committed);
    },
    [controller, formField],
  );

  const scrubEnabled =
    props.scrubbable !== false &&
    !isDisabled &&
    !isReadOnly &&
    config.interaction.scrubbing.enabled;

  const registerScrubHandler = formField?.registerScrubHandler;
  const scrubPxPerStep = Math.max(1, Math.round(config.interaction.scrubbing.sensitivity));
  const fineMultiplier = config.interaction.scrubbing.fineMultiplier;
  const coarseScrubMultiplier = config.interaction.scrubbing.coarseMultiplier;
  useEffect(() => {
    if (registerScrubHandler === undefined || !scrubEnabled) {
      return undefined;
    }
    let residualPx = 0;
    registerScrubHandler((deltaPx, multipliers) => {
      residualPx += deltaPx;
      const steps = Math.trunc(residualPx / scrubPxPerStep);
      if (steps !== 0) {
        residualPx -= steps * scrubPxPerStep;
        let mult = 1;
        if (multipliers.shift) {
          mult = coarseScrubMultiplier;
        } else if (multipliers.alt) {
          mult = fineMultiplier;
        }
        commitValue(controller.getState().value + steps * step * mult);
      }
    });
    return (): void => {
      registerScrubHandler(null);
    };
  }, [
    coarseScrubMultiplier,
    commitValue,
    controller,
    fineMultiplier,
    registerScrubHandler,
    scrubEnabled,
    scrubPxPerStep,
    step,
  ]);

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
      const outcome = controller.stepBy(direction, multiplier);
      if (outcome.kind === "noop") {
        return;
      }
      if (outcome.kind === "clamped-limit") {
        endHoldAtLimit();
        tactile.trigger("boundary");
        if (!reducedMotion) {
          setBoundaryShaking(true);
        }
        return;
      }
      if (outcome.kind === "hit-limit") {
        endHoldAtLimit();
        tactile.trigger("boundary");
      } else {
        tactile.trigger("selection");
      }
      if (!reducedMotion && config.motion.durationScale > 0) {
        setRollDirection(direction === 1 ? "up" : "down");
      }
    },
    [controller, reducedMotion, config.motion.durationScale, tactile, endHoldAtLimit],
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
      controller.handleChangeText(nextText);
      formField?.notifyChange(controller.getState().value);
    },
    [controller, formField],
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
    controller.handleFocus();
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    formField?.notifyBlur(controller.getState().value);
  }, [controller, formField]);

  const handlePointerEnter = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handlePointerLeave = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const surfaceState = controller.deriveSurfaceState();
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
  const displayValue =
    state.draftText ?? NumberInputController.formatDisplay(currentNumber, precision, props.locale);
  const canDecrement = controller.canDecrement();
  const canIncrement = controller.canIncrement();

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
        fill={fieldFill}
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
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: surfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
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
            ariaLabel={messages.decrement}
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
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              backgroundColor:
                decHovered && canDecrement ? fieldTokens.ramps.neutral.step3 : "transparent",
              color: canDecrement ? fieldTokens.foreground : fieldTokens.foregroundMuted,
              boxShadow: decFocused
                ? SurfaceEffectsResolver.resolveFocusRingShadow(
                    config.interaction.focusRing,
                    fieldTokens,
                  )
                : undefined,
              outline: "none",
              opacity: canDecrement || isDisabled ? 1 : config.interaction.disabledOpacity,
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
              scrub.handlers.onLostPointerCapture(NumberInputController.toScrubEvent(event));
            }}
            onPointerCancel={(event) => {
              scrub.handlers.onPointerCancel(NumberInputController.toScrubEvent(event));
            }}
            onPointerDown={(event) => {
              event.preventDefault();
              scrub.handlers.onPointerDown(NumberInputController.toScrubEvent(event));
            }}
            onPointerMove={(event) => {
              scrub.handlers.onPointerMove(NumberInputController.toScrubEvent(event));
            }}
            onPointerUp={(event) => {
              scrub.handlers.onPointerUp(NumberInputController.toScrubEvent(event));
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
                  ? fieldTokens.ramps.brand.step9
                  : fieldTokens.foregroundMuted,
              }}
            />
            <Box
              style={{
                width: 2,
                height: 10,
                borderRadius: 1,
                backgroundColor: scrub.isScrubbing
                  ? fieldTokens.ramps.brand.step9
                  : fieldTokens.foregroundMuted,
              }}
            />
          </Box>
        ) : null}

        <Box style={{ flexGrow: 1, minWidth: 0, overflow: "hidden" }}>
          <TextInputPrimitive
            ariaDescribedBy={describedBy}
            ariaErrorMessage={isInvalid ? formField?.errorId : undefined}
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
              color: fieldTokens.foreground,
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
            ariaLabel={messages.increment}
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
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              backgroundColor:
                incHovered && canIncrement ? fieldTokens.ramps.neutral.step3 : "transparent",
              color: canIncrement ? fieldTokens.foreground : fieldTokens.foregroundMuted,
              boxShadow: incFocused
                ? SurfaceEffectsResolver.resolveFocusRingShadow(
                    config.interaction.focusRing,
                    fieldTokens,
                  )
                : undefined,
              outline: "none",
              opacity: canIncrement || isDisabled ? 1 : config.interaction.disabledOpacity,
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
