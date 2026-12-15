import { useCallback, useContext, useId, useMemo, useState } from "react";

import { formatCurrencyMinorUnits } from "@voloux/core";
import { useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, TextInputPrimitive, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { parseCurrencyToMinorUnits } from "../utils/parse-currency-to-minor-units.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { CurrencyInputProps } from "../types/currency-input-props.js";

function deriveCurrencyState(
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

export function CurrencyInput(props: CurrencyInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.minorUnits !== undefined;
  const [uncontrolledMinorUnits, setUncontrolledMinorUnits] = useState(
    Math.trunc(props.defaultMinorUnits ?? 0),
  );
  const [uncontrolledCurrency, setUncontrolledCurrency] = useState(
    props.currency ?? props.currencies?.[0] ?? "USD",
  );
  const [draftText, setDraftText] = useState<string | undefined>(undefined);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);

  const currentMinorUnits = isControlled
    ? Math.trunc(props.minorUnits ?? 0)
    : uncontrolledMinorUnits;
  const activeCurrency = props.currency ?? uncontrolledCurrency;
  const locale = props.locale ?? "en-US";
  const exponent = props.minorUnitExponent ?? 2;
  const allowNegative = props.allowNegative !== false;

  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const inputId = props.id ?? formField?.fieldId ?? `vx-currency-input-${generatedId}`;
  const describedBy = props.ariaDescribedBy ?? formField?.describedBy;

  const fontFamily = config.typography.fontFamily.sans.join(", ");
  const typo = tokens.typography.md;

  const formattedDisplay = useMemo(
    () =>
      formatCurrencyMinorUnits({
        minorUnits: currentMinorUnits,
        currency: activeCurrency,
        locale,
        minorUnitExponent: exponent,
      }),
    [currentMinorUnits, activeCurrency, locale, exponent],
  );

  const { onChangeMinorUnits, onCurrencyChange } = props;

  const handleChangeText = useCallback(
    (nextText: string): void => {
      setDraftText(nextText);
      const parsed = parseCurrencyToMinorUnits(nextText, exponent, allowNegative);
      if (parsed !== undefined) {
        if (!isControlled) {
          setUncontrolledMinorUnits(parsed);
        }
        if (onChangeMinorUnits !== undefined) {
          onChangeMinorUnits(parsed);
        }
      }
    },
    [exponent, allowNegative, isControlled, onChangeMinorUnits],
  );

  const handleFocus = useCallback((): void => {
    setFocused(true);
    const divisor = 10 ** exponent;
    setDraftText((currentMinorUnits / divisor).toFixed(exponent));
  }, [exponent, currentMinorUnits]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    if (draftText !== undefined) {
      const parsed = parseCurrencyToMinorUnits(draftText, exponent, allowNegative);
      if (parsed !== undefined) {
        if (!isControlled) {
          setUncontrolledMinorUnits(parsed);
        }
        if (onChangeMinorUnits !== undefined) {
          onChangeMinorUnits(parsed);
        }
      }
      setDraftText(undefined);
    }
  }, [draftText, exponent, allowNegative, isControlled, onChangeMinorUnits]);

  const handleSelectCurrency = useCallback(
    (nextCurrency: string): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (props.currency === undefined) {
        setUncontrolledCurrency(nextCurrency);
      }
      if (onCurrencyChange !== undefined) {
        onCurrencyChange(nextCurrency);
      }
    },
    [isDisabled, isReadOnly, props.currency, onCurrencyChange],
  );

  const handlePointerEnter = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
  }, []);

  const surfaceState = deriveCurrencyState(isDisabled, isInvalid, focused, hovered);
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const isNegative = currentMinorUnits < 0;
  const displayValue = draftText ?? formattedDisplay;

  const uniqueCurrencies = useMemo(() => {
    const source = props.currencies ?? [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const code of source) {
      if (code.length > 0 && !seen.has(code)) {
        seen.add(code);
        list.push(code);
      }
    }
    return list;
  }, [props.currencies]);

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
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      <SurfaceFrame
        emphasis={emphasis}
        radius={tokens.radii.md}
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
          fontVariantNumeric: "tabular-nums",
          animation: shakeAnimation,
          transition: reducedMotion
            ? undefined
            : "box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <TextInputPrimitive
          ariaDescribedBy={describedBy}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel ?? `Amount in ${activeCurrency}`}
          ariaRequired={isRequired ? true : undefined}
          disabled={isDisabled}
          id={inputId}
          inputMode="decimal"
          inputType="text"
          name={props.name}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          placeholder={props.placeholder}
          readOnly={isReadOnly}
          ref={props.ref}
          style={{
            flexGrow: 1,
            width: "100%",
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: isNegative ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground,
            fontFamily,
            fontSize: typo.fontSize,
            lineHeight: `${String(typo.lineHeight)}px`,
            padding: 0,
            boxSizing: "border-box",
            transition: reducedMotion
              ? undefined
              : "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          }}
          testId={props.testId}
          value={displayValue}
        />

        {uniqueCurrencies.length > 0 ? (
          <Box
            ariaLabel="Currency selector"
            role="group"
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1"] ?? 4,
              flexShrink: 0,
            }}
          >
            {uniqueCurrencies.map((code) => {
              const isSelected = code === activeCurrency;
              return (
                <PressablePrimitive
                  ariaPressed={isSelected}
                  disabled={isDisabled || isReadOnly}
                  key={code}
                  onPress={() => {
                    handleSelectCurrency(code);
                  }}
                  style={{
                    borderWidth: 0,
                    borderRadius: tokens.radii.sm,
                    paddingInline: tokens.spacing["1.5"] ?? 6,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    backgroundColor: isSelected ? schemeTokens.ramps.brand.step3 : "transparent",
                    color: isSelected
                      ? schemeTokens.ramps.brand.step11
                      : schemeTokens.foregroundMuted,
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(
                      isSelected
                        ? config.typography.weights.semibold
                        : config.typography.weights.medium,
                    ),
                    cursor: isDisabled || isReadOnly ? "not-allowed" : "pointer",
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-currency-${code}` : undefined
                  }
                  type="button"
                >
                  {code}
                </PressablePrimitive>
              );
            })}
          </Box>
        ) : (
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
              color: focused ? schemeTokens.foreground : schemeTokens.foregroundMuted,
              flexShrink: 0,
              transition: reducedMotion
                ? undefined
                : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
          >
            {activeCurrency}
          </TextPrimitive>
        )}
      </SurfaceFrame>
    </Box>
  );
}
