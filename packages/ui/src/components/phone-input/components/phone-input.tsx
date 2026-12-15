import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

import { fuzzyFilterItems, normalizePhoneE164 } from "@voloux/core";
import { MotionView, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { defaultPhoneCountries } from "../constants/default-phone-countries.js";
import { formatPhoneDisplay } from "../utils/format-phone-display.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { PhoneCountry } from "../types/phone-country.js";
import type { PhoneInputProps } from "../types/phone-input-props.js";

const FALLBACK_COUNTRY: PhoneCountry = {
  code: "US",
  name: "United States",
  dialCode: "+1",
  flag: "US",
};

export function PhoneInput(props: PhoneInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const containerRef = useRef<unknown>(null);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const countries =
    props.countries !== undefined && props.countries.length > 0
      ? props.countries
      : defaultPhoneCountries;

  const [internalValue, setInternalValue] = useState(props.defaultValue ?? "");
  const [internalCountryCode, setInternalCountryCode] = useState(
    props.defaultCountryCode ?? countries[0]?.code ?? FALLBACK_COUNTRY.code,
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeOptionIndex, setActiveOptionIndex] = useState(0);
  const [focused, setFocused] = useState(false);

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const inputId = props.id ?? formField?.fieldId ?? `vx-phone-input-${generatedId}`;
  const describedBy = formField?.describedBy;

  const activeValue = props.value ?? internalValue;
  const activeCountryCode = props.countryCode ?? internalCountryCode;

  const selectedCountry = useMemo((): PhoneCountry => {
    const match = countries.find((item) => item.code === activeCountryCode);
    if (match !== undefined) {
      return match;
    }
    return countries[0] ?? FALLBACK_COUNTRY;
  }, [countries, activeCountryCode]);

  const filteredCountries = useMemo((): readonly PhoneCountry[] => {
    const trimmed = searchQuery.trim();
    if (trimmed.length === 0) {
      return countries;
    }
    const matches = fuzzyFilterItems(
      countries,
      trimmed,
      (country) => `${country.name} ${country.code} ${country.dialCode}`,
    );
    return matches.map((entry) => entry.item);
  }, [countries, searchQuery]);

  const emitChange = useCallback(
    (rawInput: string, country: PhoneCountry): void => {
      const formatted = formatPhoneDisplay(rawInput, country.dialCode);
      if (props.value === undefined) {
        setInternalValue(formatted);
      }
      const normalized = normalizePhoneE164(rawInput, country.dialCode);
      props.onChange?.(formatted, normalized.e164, {
        formatted,
        e164: normalized.e164,
        valid: normalized.valid,
        countryCode: country.code,
        dialCode: country.dialCode,
      });
    },
    [props],
  );

  const handleInputChange = useCallback(
    (nextText: string): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      emitChange(nextText, selectedCountry);
    },
    [isDisabled, isReadOnly, emitChange, selectedCountry],
  );

  const closePicker = useCallback((): void => {
    setPickerOpen(false);
    setSearchQuery("");
    setActiveOptionIndex(0);
  }, []);

  useOutsidePress(containerRef, closePicker, pickerOpen);

  const handleTogglePicker = useCallback((): void => {
    if (isDisabled || isReadOnly) {
      return;
    }
    setActiveOptionIndex(0);
    setPickerOpen((prev) => !prev);
  }, [isDisabled, isReadOnly]);

  const handleSelectCountry = useCallback(
    (country: PhoneCountry): void => {
      if (props.countryCode === undefined) {
        setInternalCountryCode(country.code);
      }
      setPickerOpen(false);
      setSearchQuery("");
      setActiveOptionIndex(0);
      props.onCountryChange?.(country);
      emitChange(activeValue, country);
    },
    [props, emitChange, activeValue],
  );

  const handlePickerKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (!pickerOpen) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closePicker();
        return;
      }
      if (event.key === "ArrowDown") {
        if (filteredCountries.length > 0) {
          event.preventDefault();
          setActiveOptionIndex((prev) => (prev + 1) % filteredCountries.length);
        }
        return;
      }
      if (event.key === "ArrowUp") {
        if (filteredCountries.length > 0) {
          event.preventDefault();
          setActiveOptionIndex((prev) => (prev <= 0 ? filteredCountries.length - 1 : prev - 1));
        }
        return;
      }
      if (event.key === "Enter") {
        const chosen = filteredCountries[activeOptionIndex];
        if (chosen !== undefined) {
          event.preventDefault();
          handleSelectCountry(chosen);
        }
      }
    },
    [pickerOpen, closePicker, filteredCountries, activeOptionIndex, handleSelectCountry],
  );

  const { ref: forwardedRef } = props;

  const assignRootRef = useCallback(
    (node: unknown): void => {
      containerRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const handleFocus = useCallback((): void => {
    setFocused(true);
  }, []);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  let surfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    surfaceState = "disabled";
  } else if (focused) {
    surfaceState = "focus";
  } else if (isInvalid) {
    surfaceState = "invalid";
  }

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      gap: 6,
      width: "100%",
      fontFamily: config.typography.fontFamily.sans.join(", "),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [config.typography.fontFamily.sans, props.style]);

  const controlHeight = tokens.controlHeights.md;
  const fontSize = tokens.typography.md.fontSize;
  const lineHeight = `${String(tokens.typography.md.lineHeight)}px`;

  return (
    <Box
      id={props.id}
      onKeyDown={handlePickerKeyDown}
      ref={assignRootRef}
      style={rootStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={emphasis}
        radius={tokens.radii.md}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: controlHeight,
          paddingInline: 8,
          gap: 8,
          boxSizing: "border-box",
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: isInvalid
            ? schemeTokens.ramps.danger.step8
            : schemeTokens.ramps.neutral.step6,
          animation: shakeAnimation,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <PressablePrimitive
          ariaExpanded={pickerOpen}
          ariaHasPopup="listbox"
          ariaLabel={`Select country code, current ${selectedCountry.name} ${selectedCountry.dialCode}`}
          disabled={isDisabled || isReadOnly}
          onPress={handleTogglePicker}
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingBlock: 4,
            paddingInline: 6,
            borderRadius: tokens.radii.sm,
            borderWidth: 0,
            backgroundColor: "transparent",
            cursor: isDisabled ? "not-allowed" : "pointer",
          }}
          testId={props.testId !== undefined ? `${props.testId}-country-trigger` : undefined}
          type="button"
        >
          <TextPrimitive
            as="span"
            style={{
              fontSize,
              lineHeight,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
              color: schemeTokens.ramps.neutral.step12,
            }}
          >
            {`${selectedCountry.flag ?? selectedCountry.code} ${selectedCountry.dialCode}`}
          </TextPrimitive>
          <MotionView
            durationScale={config.motion.durationScale}
            reducedMotion={config.motion.reducedMotion}
            rotate={pickerOpen ? 180 : 0}
            style={{ display: "inline-flex", alignItems: "center" }}
            tier="micro"
          >
            <StructuralIcon name="chevron-down" size={14} />
          </MotionView>
        </PressablePrimitive>

        <Box
          ariaHidden
          style={{ width: 1, height: 20, backgroundColor: schemeTokens.ramps.neutral.step5 }}
        />

        <TextInputPrimitive
          ariaDescribedBy={describedBy}
          ariaInvalid={isInvalid}
          ariaLabel={props.ariaLabel ?? "Phone number"}
          ariaRequired={formField?.required === true ? true : undefined}
          autoComplete="tel-national"
          disabled={isDisabled}
          id={inputId}
          inputMode="tel"
          inputType="tel"
          onBlur={handleBlur}
          onChangeText={handleInputChange}
          onFocus={handleFocus}
          placeholder={props.placeholder ?? "(555) 123-4567"}
          readOnly={isReadOnly}
          style={{
            flex: 1,
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            fontSize,
            lineHeight,
            color: schemeTokens.ramps.neutral.step12,
          }}
          testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
          value={activeValue}
        />
      </SurfaceFrame>

      {pickerOpen ? (
        <SurfaceFrame
          emphasis="soft"
          radius={tokens.radii.md}
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            marginTop: 4,
            zIndex: config.layout.zIndex.dropdown,
            display: "flex",
            flexDirection: "column",
            gap: 6,
            padding: 8,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.ramps.neutral.step6,
            transformOrigin: "top center",
            animation: reducedMotion
              ? undefined
              : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          testID={props.testId !== undefined ? `${props.testId}-country-list` : undefined}
          tier="floating"
        >
          <TextInputPrimitive
            ariaLabel="Search country"
            inputType="search"
            onChangeText={(nextQuery) => {
              setSearchQuery(nextQuery);
              setActiveOptionIndex(0);
            }}
            onKeyDown={handlePickerKeyDown}
            placeholder={props.searchPlaceholder ?? "Search country or dial code..."}
            style={{
              width: "100%",
              boxSizing: "border-box",
              paddingBlock: 6,
              paddingInline: 8,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.ramps.neutral.step6,
              borderRadius: tokens.radii.sm,
              fontSize: tokens.typography.sm.fontSize,
              backgroundColor: "transparent",
              color: schemeTokens.ramps.neutral.step12,
            }}
            testId={props.testId !== undefined ? `${props.testId}-country-search` : undefined}
            value={searchQuery}
          />

          <Box
            role="listbox"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 2,
              maxHeight: 200,
              overflowY: "auto",
            }}
          >
            {filteredCountries.map((country, index) => {
              const isSelected = country.code === selectedCountry.code;
              const isHighlighted = index === activeOptionIndex;
              return (
                <PressablePrimitive
                  ariaSelected={isSelected}
                  key={country.code}
                  onHoverIn={() => {
                    setActiveOptionIndex(index);
                  }}
                  onPress={() => {
                    handleSelectCountry(country);
                  }}
                  role="option"
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingBlock: 6,
                    paddingInline: 8,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor:
                      isSelected || isHighlighted ? schemeTokens.ramps.brand.step3 : "transparent",
                    cursor: "pointer",
                  }}
                  testId={
                    props.testId !== undefined
                      ? `${props.testId}-country-${country.code}`
                      : undefined
                  }
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      color: schemeTokens.ramps.neutral.step12,
                    }}
                  >
                    {`${country.flag ?? country.code} ${country.name}`}
                  </TextPrimitive>
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      color: schemeTokens.ramps.neutral.step11,
                    }}
                  >
                    {country.dialCode}
                  </TextPrimitive>
                </PressablePrimitive>
              );
            })}
          </Box>
        </SurfaceFrame>
      ) : null}
    </Box>
  );
}
