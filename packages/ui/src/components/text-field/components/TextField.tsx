import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

import { UnicodeTextHelper, useMvcController } from "@voloux/ui/core";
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
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import {
  FieldPressController,
  FieldReachStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  PaintStyleResolver,
  SurfaceEffectsResolver,
  TextSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import {
  FormFieldContext,
  mergeDescribedBy,
  useFormFieldChange,
  useFormFieldValue,
} from "../../form-field/index.js";
import { TextFieldController } from "../controllers/text_field_controller.js";
import { TextFieldMetricsStyleResolver } from "../styles/text_field_metrics_style_resolver.js";

import type { ReactElement } from "react";

import type { FormFieldState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TextFieldProps } from "../types/text_field_props.js";

export function TextField(props: TextFieldProps): ReactElement {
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
  const size = props.size ?? "md";
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const fieldFill = given.fill ?? InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const inputId = props.id ?? formField?.fieldId ?? `vx-text-field-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);
  const labelMode = props.labelMode ?? "static";
  const hasLabel = props.label !== undefined && props.label.length > 0;
  const isFloating = labelMode === "floating" && hasLabel;

  const [clearHovered, setClearHovered] = useState(false);
  const [clearFocused, setClearFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const onChange = useFormFieldChange(props.onChange);
  const [fieldState, controller] = useMvcController<FormFieldState<string>, TextFieldController>(
    () => new TextFieldController(props.value ?? props.defaultValue ?? "", isControlled),
    (instance) => {
      instance.syncTextFieldOptions({
        controlled: isControlled,
        value: props.value,
        disabled: isDisabled,
        readOnly: isReadOnly,
        invalid: isInvalid,
        onChange,
        onClear: props.onClear,
        onFocus: props.onFocus,
        onBlur: props.onBlur,
      });
    },
  );

  const currentValue = fieldState.value;
  const { focused } = fieldState;
  useFormFieldValue(currentValue, focused);
  const isFloated = controller.isFloated(props.placeholder);

  const resolvedShape = props.shape ?? config.defaults.input.shape;
  const metrics = useMemo(
    () =>
      TextFieldMetricsStyleResolver.resolve({
        tokens,
        size,
        baseSize: config.typography.baseSize,
        shape: resolvedShape,
        explicitShape: props.shape !== undefined,
      }),
    [tokens, size, config.typography.baseSize, resolvedShape, props.shape],
  );
  const surfaceState = controller.deriveSurfaceState();
  const isBorderless =
    (props.borderless ?? config.defaults.input.borderless) && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const floatingLabelTransition = reducedMotion
    ? undefined
    : "top var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), font-size var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      controller.commitValue(nextValue);
    },
    [controller],
  );

  const inputNodeRef = useRef<unknown>(null);
  const { ref: forwardedRef } = props;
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

  const handleClear = useCallback((): void => {
    controller.handleClear(inputNodeRef.current);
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

  const showClearButton = controller.canClear(props.clearable);
  const { maxLength, onSubmit } = props;
  const showCounter = maxLength !== undefined && props.showCharacterCount !== false;
  const reachStart = props.prefix === undefined ? metrics.paddingInline : 0;
  const reachEnd = props.suffix === undefined && !showClearButton ? metrics.paddingInline : 0;

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["1.5"] ?? 6,
      width: "100%",
      boxSizing: "border-box",
    };
    return { ...base, ...given.outer };
  }, [tokens.spacing, given.outer]);

  const inputStyle = useMemo<PrimitiveStyle>(
    () => ({
      flexGrow: 1,
      width: "100%",
      minWidth: 0,
      borderWidth: 0,
      outline: "none",
      backgroundColor: "transparent",
      color: fieldTokens.foreground,
      fontFamily,
      fontSize: metrics.fontSize,
      lineHeight: `${String(metrics.lineHeight)}px`,
      paddingTop: isFloating ? 16 : 0,
      paddingBottom: isFloating ? 4 : 0,
      ...FieldReachStyleResolver.resolvePadding({ start: reachStart, end: reachEnd }),
      boxSizing: "border-box",
    }),
    [
      fieldTokens.foreground,
      fontFamily,
      metrics.fontSize,
      metrics.lineHeight,
      isFloating,
      reachStart,
      reachEnd,
    ],
  );

  const affixTextStyle: PrimitiveStyle = {
    fontFamily,
    fontSize: metrics.fontSize,
    lineHeight: `${String(metrics.lineHeight)}px`,
    color: fieldTokens.foregroundMuted,
    whiteSpace: "nowrap",
  };

  return (
    <Box
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      {hasLabel && !isFloating ? (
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
        radius={metrics.radius}
        ref={FieldPressController.observe}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          position: "relative",
          minHeight: isFloating ? Math.max(48, metrics.height + 8) : metrics.height,
          paddingInline: metrics.paddingInline,
          gap: metrics.gap,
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
            fill: props.fill,
          }),
          ...given.paint,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        {props.prefix !== undefined ? (
          <Box
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexShrink: 0,
              color: fieldTokens.foregroundMuted,
            }}
          >
            <TextSlot content={props.prefix} style={affixTextStyle} />
          </Box>
        ) : null}

        <Box
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            minWidth: 0,
            ...FieldReachStyleResolver.resolveBox({ start: reachStart, end: reachEnd }),
          }}
        >
          {isFloating ? (
            <TextPrimitive
              as="label"
              htmlFor={inputId}
              style={{
                position: "absolute",
                insetInlineStart: reachStart,
                top: isFloated ? 2 : "50%",
                transform: isFloated ? "translateY(0)" : "translateY(-50%)",
                fontFamily,
                fontSize: isFloated ? tokens.typography.xs.fontSize : metrics.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                color: isInvalid ? fieldTokens.ramps.danger.step11 : fieldTokens.foregroundMuted,
                pointerEvents: "none",
                transition: floatingLabelTransition,
                ...UiLabelStyleResolver.resolve(config),
              }}
            >
              {props.label}
            </TextPrimitive>
          ) : null}

          <TextInputPrimitive
            ariaDescribedBy={describedBy}
            ariaInvalid={isInvalid ? true : undefined}
            ariaLabel={props.ariaLabel}
            ariaRequired={isRequired ? true : undefined}
            autoCapitalize={props.autoCapitalize}
            autoComplete={props.autoComplete}
            autoCorrect={props.autoCorrect}
            disabled={isDisabled}
            enterKeyHint={props.enterKeyHint}
            id={inputId}
            inputMode={props.inputMode}
            inputType={props.inputType ?? "text"}
            maxLength={props.maxLength}
            name={props.name}
            onBlur={handleBlur}
            onChangeText={handleChangeText}
            onFocus={handleFocus}
            onSubmit={onSubmit}
            placeholder={props.placeholder}
            readOnly={isReadOnly}
            ref={assignInputRef}
            spellCheck={props.spellCheck}
            style={inputStyle}
            testId={props.testId}
            value={currentValue}
          />
        </Box>

        {showClearButton ? (
          <PressablePrimitive
            ariaLabel={props.clearLabel ?? messages.clearInput}
            expandHitTarget
            onBlur={() => {
              setClearFocused(false);
            }}
            onFocus={() => {
              setClearFocused(shouldShowFocusRing());
            }}
            onHoverIn={() => {
              setClearHovered(true);
            }}
            onHoverOut={() => {
              setClearHovered(false);
            }}
            onPress={handleClear}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: TextScaleResolver.resolveRoom(tokens, 22),
              height: TextScaleResolver.resolveRoom(tokens, 22),
              flexShrink: 0,
              borderWidth: 0,
              borderRadius: tokens.radii.full,
              backgroundColor: clearHovered
                ? TonalFillResolver.resolve(fieldTokens)
                : "transparent",
              color:
                clearHovered || clearFocused ? fieldTokens.foreground : fieldTokens.foregroundMuted,
              boxShadow: clearFocused
                ? SurfaceEffectsResolver.resolveFocusRingShadow(
                    config.interaction.focusRing,
                    fieldTokens,
                  )
                : undefined,
              outline: "none",
              cursor: "pointer",
              padding: 0,
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
            type="button"
          >
            <Icon name="x-lg" size="xs" />
          </PressablePrimitive>
        ) : null}

        {props.suffix !== undefined ? (
          <Box
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexShrink: 0,
              color: fieldTokens.foregroundMuted,
            }}
          >
            <TextSlot content={props.suffix} style={affixTextStyle} />
          </Box>
        ) : null}
      </SurfaceFrame>

      {showCounter ? (
        <Box style={{ display: "flex", flexDirection: "row", justifyContent: "flex-end" }}>
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontVariantNumeric: "tabular-nums",
              color: TextFieldController.resolveCounterToneColor(
                UnicodeTextHelper.countGraphemes(currentValue),
                maxLength,
                schemeTokens.foregroundMuted,
                schemeTokens.ramps.warning.step11,
                schemeTokens.ramps.danger.step11,
              ),
              transition: reducedMotion
                ? undefined
                : "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-counter` : undefined}
          >
            {`${String(UnicodeTextHelper.countGraphemes(currentValue))}/${String(maxLength)}`}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
