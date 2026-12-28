import { useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef } from "react";

import {
  CurrencyFormatter,
  NestedEventGuard,
  composeRefs,
  useMvcController,
} from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextInputPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useScrubDrag } from "../../../hooks/use-scrub-drag/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ButtonRadiusResolver,
  FieldPressController,
  FieldReachStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  PaintStyleResolver,
} from "../../../shared/index.js";
import {
  FormFieldContext,
  mergeDescribedBy,
  useFormFieldChange,
  useFormFieldValue,
} from "../../form-field/index.js";
import { CurrencyInputController } from "../controllers/currency_input_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CurrencyInputProps } from "../types/currency_input_props.js";
import type { CurrencyInputState } from "../types/currency_input_state.js";

export function CurrencyInput(props: CurrencyInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { locale: i18nLocale } = useVolouxMessages();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.minorUnits !== undefined;
  const isCurrencyControlled = props.currency !== undefined;
  const locale = props.locale ?? i18nLocale;
  const allowNegative = props.allowNegative !== false;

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
  const inputId = props.id ?? formField?.fieldId ?? `vx-currency-input-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);
  const tactile = useTactileFeedback();
  const inputRef = useRef<unknown>(null);
  const assignInputRef = useMemo(() => composeRefs(inputRef, props.ref), [props.ref]);

  const onChangeMinorUnits = useFormFieldChange(props.onChangeMinorUnits);
  const [state, controller] = useMvcController<CurrencyInputState, CurrencyInputController>(
    () =>
      new CurrencyInputController(
        props.minorUnits ?? props.defaultMinorUnits ?? 0,
        props.currency ?? props.currencies?.[0] ?? "USD",
        props.minorUnitExponent,
        allowNegative,
      ),
    (instance) => {
      instance.setLocale(locale);
      instance.syncOptions({
        controlledMinorUnits: isControlled,
        minorUnits: props.minorUnits,
        controlledCurrency: isCurrencyControlled,
        currency: props.currency,
        exponent: props.minorUnitExponent,
        allowNegative,
        disabled: isDisabled,
        readOnly: isReadOnly,
        invalid: isInvalid,
        onChangeMinorUnits,
        onCurrencyChange: props.onCurrencyChange,
      });
    },
  );

  const currentMinorUnits = state.minorUnits;
  const activeCurrency = state.currency;
  const { exponent, focused } = state;
  useFormFieldValue(currentMinorUnits, focused);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.4);

  const formattedDisplay = useMemo(
    () =>
      CurrencyFormatter.formatCurrencyMinorUnits({
        minorUnits: currentMinorUnits,
        currency: activeCurrency,
        locale,
        minorUnitExponent: exponent,
      }),
    [currentMinorUnits, activeCurrency, locale, exponent],
  );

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
      controller.commitMinorUnits(nextRaw);
    },
    [controller],
  );

  // Before anything is painted, so that nobody sees the old number in the new currency.
  useLayoutEffect(() => {
    controller.settleChosenCurrency();
  }, [activeCurrency, controller]);

  const scrubEnabled =
    props.scrubbable !== false &&
    !isDisabled &&
    !isReadOnly &&
    config.interaction.scrubbing.enabled;

  const registerScrubHandler = formField?.registerScrubHandler;
  const scrubPxPerStep = Math.max(1, Math.round(config.interaction.scrubbing.sensitivity));
  const coarseScrubMult = config.interaction.scrubbing.coarseMultiplier;
  const fineScrubMult = config.interaction.scrubbing.fineMultiplier;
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
          mult = coarseScrubMult;
        } else if (multipliers.alt) {
          mult = fineScrubMult;
        }
        commitMinorUnits(
          controller.getState().minorUnits + Math.round(steps * majorUnitStep * mult),
        );
      }
    });
    return (): void => {
      registerScrubHandler(null);
    };
  }, [
    coarseScrubMult,
    commitMinorUnits,
    controller,
    fineScrubMult,
    majorUnitStep,
    registerScrubHandler,
    scrubEnabled,
    scrubPxPerStep,
  ]);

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
      const feedback = controller.handleKeyDown(
        event,
        config.interaction.scrubbing.coarseMultiplier,
      );
      if (feedback !== null) {
        tactile.trigger(feedback);
      }
    },
    [config.interaction.scrubbing.coarseMultiplier, controller, tactile],
  );

  const handleChangeText = useCallback(
    (nextText: string): void => {
      controller.handleChangeText(nextText);
    },
    [controller],
  );

  const handleFocus = useCallback((): void => {
    controller.handleFocus();
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur(inputRef.current);
    formField?.notifyBlur();
  }, [controller, formField]);

  const handleSelectCurrency = useCallback(
    (nextCurrency: string): void => {
      if (controller.handleSelectCurrency(nextCurrency)) {
        tactile.trigger("selection");
      }
    },
    [controller, tactile],
  );

  const handlePointerEnter = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handlePointerLeave = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const surfaceState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const isNegative = currentMinorUnits < 0;
  const displayValue = state.draftText ?? formattedDisplay;
  const paddingInline = tokens.spacing["3"] ?? 12;

  const uniqueCurrencies = useMemo(
    () => CurrencyInputController.getUniqueCurrencies(props.currencies),
    [props.currencies],
  );

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = { display: "inline-flex", width: "100%", boxSizing: "border-box" };
    return { ...base, ...given.outer };
  }, [given.outer]);

  return (
    <Box
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={focused}
        invalid={isInvalid}
        radius={InputSurfaceStyleResolver.resolveRadius(tokens, config.defaults.input.shape)}
        ref={FieldPressController.observe}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          // In a narrow field the currencies move below the amount instead of covering it.
          flexWrap: "wrap",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline,
          paddingBlock: tokens.spacing["1"] ?? 4,
          columnGap: tokens.spacing["2"] ?? 8,
          width: "100%",
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          cursor: isDisabled ? undefined : "text",
          fontVariantNumeric: "tabular-nums",
          animation: shakeAnimation,
          transition: reducedMotion
            ? undefined
            : "box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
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
          ariaDescribedBy={describedBy}
          ariaErrorMessage={isInvalid ? formField?.errorId : undefined}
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
          placeholder={props.placeholder ?? controller.formatPlaceholder()}
          readOnly={isReadOnly}
          ref={assignInputRef}
          style={{
            flexGrow: 1,
            flexShrink: 1,
            // Room for about ten digits.
            flexBasis: Math.round(inputFontSize * 6) + paddingInline,
            width: "100%",
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: isNegative ? fieldTokens.ramps.danger.step11 : fieldTokens.foreground,
            fontFamily,
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            fontVariantNumeric: "tabular-nums",
            paddingBlock: 0,
            boxSizing: "border-box",
            ...FieldReachStyleResolver.resolve({ start: paddingInline }),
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
            dataAttributes={scrubEnabled ? NestedEventGuard.PRESS_AREA : undefined}
            onLostPointerCapture={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onLostPointerCapture(
                      CurrencyInputController.toScrubEvent(event),
                    );
                  }
                : undefined
            }
            onPointerCancel={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerCancel(CurrencyInputController.toScrubEvent(event));
                  }
                : undefined
            }
            onPointerDown={
              scrubEnabled
                ? (event) => {
                    // Scrubbing captures the pointer on this group, which retargets the
                    // following click away from the pressed currency button. A press
                    // that starts on a button therefore must not begin a scrub.
                    if (CurrencyInputController.startedOnChildElement(event)) {
                      return;
                    }
                    scrub.handlers.onPointerDown(CurrencyInputController.toScrubEvent(event));
                  }
                : undefined
            }
            onPointerMove={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerMove(CurrencyInputController.toScrubEvent(event));
                  }
                : undefined
            }
            onPointerUp={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerUp(CurrencyInputController.toScrubEvent(event));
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
                  expandHitTarget
                  key={code}
                  onPress={() => {
                    handleSelectCurrency(code);
                  }}
                  style={{
                    borderWidth: 0,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    paddingInline: tokens.spacing["1.5"] ?? 6,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                    backgroundColor: isSelected
                      ? TonalFillResolver.resolve(fieldTokens, "subtle", "brand")
                      : "transparent",
                    color: isSelected
                      ? fieldTokens.ramps.brand.step11
                      : fieldTokens.foregroundMuted,
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    letterSpacing: "0.06em",
                    fontWeight: FontWeightStyleResolver.resolve(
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
            dataAttributes={scrubEnabled ? NestedEventGuard.PRESS_AREA : undefined}
            onLostPointerCapture={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onLostPointerCapture(
                      CurrencyInputController.toScrubEvent(event),
                    );
                  }
                : undefined
            }
            onPointerCancel={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerCancel(CurrencyInputController.toScrubEvent(event));
                  }
                : undefined
            }
            onPointerDown={
              scrubEnabled
                ? (event) => {
                    event.preventDefault();
                    scrub.handlers.onPointerDown(CurrencyInputController.toScrubEvent(event));
                  }
                : undefined
            }
            onPointerMove={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerMove(CurrencyInputController.toScrubEvent(event));
                  }
                : undefined
            }
            onPointerUp={
              scrubEnabled
                ? (event) => {
                    scrub.handlers.onPointerUp(CurrencyInputController.toScrubEvent(event));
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
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                color:
                  focused || scrub.isScrubbing
                    ? fieldTokens.foreground
                    : fieldTokens.foregroundMuted,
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
