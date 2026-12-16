import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { formatCurrencyMinorUnits } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextInputPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useScrubDrag } from "../../../hooks/use-scrub-drag.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { mergeDescribedBy } from "../../form-field/utils/merge-described-by.js";
import { resolveInputRadius } from "../../text-field/styles/resolve-input-radius.js";
import { parseCurrencyToMinorUnits } from "../utils/parse-currency-to-minor-units.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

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

function startedOnChildElement(event: object): boolean {
  if (!("target" in event) || !("currentTarget" in event)) {
    return false;
  }
  const { target, currentTarget } = event;
  return (
    typeof target === "object" &&
    target !== null &&
    typeof currentTarget === "object" &&
    currentTarget !== null &&
    target !== currentTarget
  );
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
  const tactile = useTactileFeedback();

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
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.4);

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
  const majorUnitStep = Math.max(1, 10 ** exponent);
  const prevInvalidRef = useRef(isInvalid);

  useEffect(() => {
    if (isInvalid && !prevInvalidRef.current) {
      tactile.trigger("warningError");
    }
    prevInvalidRef.current = isInvalid;
  }, [isInvalid, tactile]);

  const commitMinorUnits = useCallback(
    (nextRaw: number): void => {
      const truncated = Math.trunc(nextRaw);
      const next = allowNegative ? truncated : Math.max(0, truncated);
      if (!isControlled) {
        setUncontrolledMinorUnits(next);
      }
      if (focused) {
        setDraftText((next / majorUnitStep).toFixed(exponent));
      } else {
        setDraftText(undefined);
      }
      if (onChangeMinorUnits !== undefined) {
        onChangeMinorUnits(next);
      }
    },
    [allowNegative, exponent, focused, isControlled, majorUnitStep, onChangeMinorUnits],
  );

  const scrubEnabled =
    props.scrubbable !== false &&
    !isDisabled &&
    !isReadOnly &&
    config.interaction.scrubbing.enabled;

  const scrub = useScrubDrag({
    axis: "horizontal",
    value: currentMinorUnits,
    min: allowNegative ? undefined : 0,
    step: majorUnitStep,
    enabled: props.scrubbable !== false && !isDisabled && !isReadOnly,
    onValueChange: commitMinorUnits,
  });

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly shiftKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
        return;
      }
      event.preventDefault();
      const direction = event.key === "ArrowUp" ? 1 : -1;
      const multiplier = event.shiftKey ? config.interaction.scrubbing.coarseMultiplier : 1;
      const rawNext = currentMinorUnits + direction * majorUnitStep * multiplier;
      const next = allowNegative ? Math.trunc(rawNext) : Math.max(0, Math.trunc(rawNext));
      if (next === currentMinorUnits) {
        tactile.trigger("boundary");
        return;
      }
      if (!allowNegative && next === 0) {
        tactile.trigger("boundary");
      } else {
        tactile.trigger("selection");
      }
      commitMinorUnits(next);
    },
    [
      allowNegative,
      commitMinorUnits,
      config.interaction.scrubbing.coarseMultiplier,
      currentMinorUnits,
      isDisabled,
      isReadOnly,
      majorUnitStep,
      tactile,
    ],
  );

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
      // Typing already reported every parsed value; re-emitting an unchanged amount on
      // blur made simply tabbing through the field look like an edit.
      if (parsed !== undefined && parsed !== currentMinorUnits) {
        if (!isControlled) {
          setUncontrolledMinorUnits(parsed);
        }
        if (onChangeMinorUnits !== undefined) {
          onChangeMinorUnits(parsed);
        }
      }
      setDraftText(undefined);
    }
  }, [draftText, exponent, allowNegative, isControlled, onChangeMinorUnits, currentMinorUnits]);

  const handleSelectCurrency = useCallback(
    (nextCurrency: string): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (props.currency === undefined) {
        setUncontrolledCurrency(nextCurrency);
      }
      tactile.trigger("selection");
      if (onCurrencyChange !== undefined) {
        onCurrencyChange(nextCurrency);
      }
    },
    [isDisabled, isReadOnly, props.currency, onCurrencyChange, tactile],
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
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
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
        focused={focused}
        invalid={isInvalid}
        radius={resolveInputRadius(tokens, config.defaults.input.shape)}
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
          onKeyDown={handleKeyDown}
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
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            fontVariantNumeric: "tabular-nums",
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
            onLostPointerCapture={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onLostPointerCapture(toScrubEvent(event));
                  }
                : undefined
            }
            onPointerCancel={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerCancel(toScrubEvent(event));
                  }
                : undefined
            }
            onPointerDown={
              scrubEnabled
                ? (event) => {
                    // Scrubbing captures the pointer on this group, which retargets the
                    // following click away from the pressed currency button. A press
                    // that starts on a button therefore must not begin a scrub.
                    if (startedOnChildElement(event)) {
                      return;
                    }
                    scrub.handlers.onPointerDown(toScrubEvent(event));
                  }
                : undefined
            }
            onPointerMove={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerMove(toScrubEvent(event));
                  }
                : undefined
            }
            onPointerUp={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerUp(toScrubEvent(event));
                  }
                : undefined
            }
            role="group"
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1"] ?? 4,
              flexShrink: 0,
              cursor: scrubEnabled ? "ew-resize" : undefined,
              touchAction: scrubEnabled ? "none" : undefined,
              userSelect: scrubEnabled ? "none" : undefined,
            }}
            testId={props.testId !== undefined ? `${props.testId}-scrub` : undefined}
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
                    letterSpacing: "0.06em",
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
          <Box
            onLostPointerCapture={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onLostPointerCapture(toScrubEvent(event));
                  }
                : undefined
            }
            onPointerCancel={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerCancel(toScrubEvent(event));
                  }
                : undefined
            }
            onPointerDown={
              scrubEnabled
                ? (event) => {
                    event.preventDefault();
                    scrub.handlers.onPointerDown(toScrubEvent(event));
                  }
                : undefined
            }
            onPointerMove={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerMove(toScrubEvent(event));
                  }
                : undefined
            }
            onPointerUp={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerUp(toScrubEvent(event));
                  }
                : undefined
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexShrink: 0,
              cursor: scrubEnabled ? "ew-resize" : undefined,
              touchAction: scrubEnabled ? "none" : undefined,
              userSelect: scrubEnabled ? "none" : undefined,
            }}
            testId={props.testId !== undefined ? `${props.testId}-scrub` : undefined}
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: tokens.typography.xs.fontSize,
                letterSpacing: "0.06em",
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color:
                  focused || scrub.isScrubbing
                    ? schemeTokens.foreground
                    : schemeTokens.foregroundMuted,
                flexShrink: 0,
                transition: reducedMotion
                  ? undefined
                  : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
            >
              {activeCurrency}
            </TextPrimitive>
          </Box>
        )}
      </SurfaceFrame>
    </Box>
  );
}
