import { useCallback, useContext, useId, useMemo, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import {
  ButtonRadiusResolver,
  FieldPressController,
  FieldReachStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  PaintStyleResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
  literalTextInput,
} from "../../../shared/index.js";
import {
  FormFieldContext,
  mergeDescribedBy,
  useFormFieldChange,
  useFormFieldValue,
} from "../../form-field/index.js";
import { PasswordInputController } from "../controllers/password_input_controller.js";
import { evaluatePasswordStrength } from "../utils/evaluate_password_strength.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PasswordInputProps } from "../types/password_input_props.js";
import type { PasswordInputState } from "../types/password_input_state.js";

export function PasswordInput(props: PasswordInputProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.value !== undefined;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;

  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const [toggleHovered, setToggleHovered] = useState(false);
  const [toggleFocused, setToggleFocused] = useState(false);
  const [togglePressed, setTogglePressed] = useState(false);

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<PasswordInputState, PasswordInputController>(
    () => new PasswordInputController(props.value ?? props.defaultValue ?? "", isControlled),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        value: props.value,
        disabled: isDisabled,
        readOnly: isReadOnly,
        invalid: isInvalid,
        onChange,
        onFocus: props.onFocus,
        onBlur: props.onBlur,
      });
    },
  );

  const currentValue = state.value;
  const { revealed, focused, detectedCapsLock } = state;
  useFormFieldValue(currentValue, focused);
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const fieldFill = given.fill ?? InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const inputRadius = InputSurfaceStyleResolver.resolveRadius(
    tokens,
    props.shape ?? config.defaults.input.shape,
    false,
    props.shape !== undefined,
  );
  const inputId = props.id ?? formField?.fieldId ?? `vx-password-input-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.4);

  const strength = useMemo(() => evaluatePasswordStrength(currentValue), [currentValue]);
  const surfaceState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const showCapsLock =
    props.capsLockActive === true || (props.capsLockActive === undefined && detectedCapsLock);

  const { onSubmit } = props;

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      controller.handleChangeText(nextValue);
    },
    [controller],
  );

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly getModifierState?: ((key: string) => boolean) | undefined;
    }): void => {
      controller.handleKeyDown(event);
    },
    [controller],
  );

  const handleToggleReveal = useCallback((): void => {
    controller.handleToggleReveal();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus();
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    formField?.notifyBlur();
  }, [controller, formField]);

  const handlePointerEnter = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handlePointerLeave = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const strengthFillColor = schemeTokens.ramps[strength.tone].step9;
  const strengthTextColor =
    strength.tone === "neutral"
      ? schemeTokens.foregroundMuted
      : schemeTokens.ramps[strength.tone].step11;

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["1.5"] ?? 6,
      width: "100%",
      boxSizing: "border-box",
    };
    return { ...base, ...given.outer };
  }, [tokens.spacing, given.outer]);

  const hasLabel = props.label !== undefined && props.label.length > 0;

  return (
    <Box
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      {hasLabel ? (
        <TextPrimitive
          as="label"
          htmlFor={inputId}
          style={{
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
            color: isInvalid ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground,
            ...UiLabelStyleResolver.resolve(config),
          }}
        >
          {props.label}
        </TextPrimitive>
      ) : null}

      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={focused}
        invalid={isInvalid}
        radius={inputRadius}
        ref={FieldPressController.observe}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline: tokens.spacing["3"] ?? 12,
          gap: tokens.spacing["2"] ?? 8,
          width: "100%",
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          cursor: isDisabled ? undefined : "text",
          animation: shakeAnimation,
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: surfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
          ...given.paint,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <TextInputPrimitive
          {...literalTextInput}
          ariaDescribedBy={describedBy}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel}
          ariaRequired={isRequired ? true : undefined}
          autoComplete={props.autoComplete ?? "current-password"}
          disabled={isDisabled}
          enterKeyHint={props.enterKeyHint}
          id={inputId}
          inputType={revealed ? "text" : "password"}
          name={props.name}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          onSubmit={onSubmit}
          placeholder={props.placeholder}
          readOnly={isReadOnly}
          ref={props.ref}
          secureTextEntry={!revealed}
          style={{
            flexGrow: 1,
            width: "100%",
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: fieldTokens.foreground,
            fontFamily,
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            paddingBlock: 0,
            boxSizing: "border-box",
            ...FieldReachStyleResolver.resolve({ start: tokens.spacing["3"] ?? 12 }),
          }}
          testId={props.testId}
          value={currentValue}
        />

        {showCapsLock ? (
          <TextPrimitive
            as="span"
            role="status"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
              letterSpacing: "0.06em",
              color: fieldTokens.ramps.warning.step11,
              backgroundColor: fieldTokens.ramps.warning.step3,
              borderRadius: tokens.radii.full,
              paddingInline: tokens.spacing["2"] ?? 8,
              paddingBlock: tokens.spacing["0.5"] ?? 2,
              flexShrink: 0,
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-caps-lock` : undefined}
          >
            CAPS
          </TextPrimitive>
        ) : null}

        <PressablePrimitive
          ariaLabel={messages.showPassword}
          ariaPressed={revealed}
          disabled={isDisabled}
          expandHitTarget
          onBlur={() => {
            setToggleFocused(false);
            setTogglePressed(false);
          }}
          onFocus={() => {
            setToggleFocused(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            if (!isDisabled) {
              setToggleHovered(true);
            }
          }}
          onHoverOut={() => {
            setToggleHovered(false);
            setTogglePressed(false);
          }}
          onPress={handleToggleReveal}
          onPressIn={() => {
            if (!isDisabled) {
              setTogglePressed(true);
            }
          }}
          onPressOut={() => {
            setTogglePressed(false);
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 0,
            borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
            backgroundColor: toggleHovered ? TonalFillResolver.resolve(fieldTokens) : "transparent",
            color:
              toggleHovered || toggleFocused ? fieldTokens.foreground : fieldTokens.foregroundMuted,
            boxShadow: toggleFocused
              ? SurfaceEffectsResolver.resolveFocusRingShadow(
                  config.interaction.focusRing,
                  fieldTokens,
                )
              : undefined,
            outline: "none",
            cursor: isDisabled ? "not-allowed" : "pointer",
            padding: tokens.spacing["0.5"] ?? 2,
            flexShrink: 0,
            transform: togglePressed && !reducedMotion ? "scale(0.92)" : undefined,
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          suppressDefaultFocusRing
          testId={props.testId !== undefined ? `${props.testId}-toggle` : undefined}
          type="button"
        >
          <Icon name={revealed ? "eye-slash" : "eye"} size="md" />
        </PressablePrimitive>
      </SurfaceFrame>

      {props.showStrengthMeter === true ? (
        <Box
          ariaLabel="Password strength"
          ariaValueMax={4}
          ariaValueMin={0}
          ariaValueNow={strength.score}
          ariaValueText={strength.label.length > 0 ? strength.label : "Empty"}
          role="meter"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["1"] ?? 4,
            width: "100%",
          }}
          testId={props.testId !== undefined ? `${props.testId}-strength` : undefined}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              gap: tokens.spacing["1"] ?? 4,
              width: "100%",
            }}
          >
            {PasswordInputController.STRENGTH_SEGMENTS.map((segment) => {
              const active = strength.score >= segment.threshold;
              return (
                <Box
                  key={segment.id}
                  style={{
                    flexGrow: 1,
                    height: 4,
                    borderRadius: tokens.radii.full,
                    backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium"),
                    overflow: "hidden",
                  }}
                >
                  <Box
                    style={{
                      width: active ? "100%" : "0%",
                      height: "100%",
                      borderRadius: tokens.radii.full,
                      backgroundColor: strengthFillColor,
                      transition: reducedMotion
                        ? undefined
                        : "width var(--vx-motion-duration-base) var(--vx-motion-ease-enter), background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                    }}
                  />
                </Box>
              );
            })}
          </Box>
          {strength.label.length > 0 ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                color: strengthTextColor,
                transition: reducedMotion
                  ? undefined
                  : "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
              }}
            >
              {strength.label}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}
      {props.showStrengthMeter === true ? (
        // role="meter" is not a live region and its children are presentational, so the
        // rating a sighted user watches change needs its own polite announcement.
        <Box
          ariaLive="polite"
          role="status"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            opacity: 0,
            pointerEvents: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-strength-live` : undefined}
        >
          <TextPrimitive as="span">
            {strength.label.length > 0 ? `Password strength: ${strength.label}` : ""}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
