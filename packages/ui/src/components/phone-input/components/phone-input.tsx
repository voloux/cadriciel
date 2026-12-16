import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { fuzzyFilterItems, normalizePhoneE164 } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { resolveInputRadius } from "../../text-field/styles/resolve-input-radius.js";
import { defaultPhoneCountries } from "../constants/default-phone-countries.js";
import { formatPhoneDisplay } from "../utils/format-phone-display.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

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
  const triggerRef = useRef<unknown>(null);
  const searchRef = useRef<unknown>(null);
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
  const listboxId = `${inputId}-countries`;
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

  // Opening the picker moves focus to its search field so the keyboard can filter and
  // arrow through countries; before, focus stayed on the trigger outside the popup.
  useEffect(() => {
    if (pickerOpen) {
      focusDomElement(searchRef.current);
    }
  }, [pickerOpen]);

  const dismissPicker = useCallback((): void => {
    closePicker();
    focusDomElement(triggerRef.current);
  }, [closePicker]);

  const handleTogglePicker = useCallback((): void => {
    if (isDisabled || isReadOnly) {
      return;
    }
    setActiveOptionIndex(0);
    setPickerOpen((prev) => !prev);
  }, [isDisabled, isReadOnly]);

  const handleSelectCountry = useCallback(
    (country: PhoneCountry): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (props.countryCode === undefined) {
        setInternalCountryCode(country.code);
      }
      dismissPicker();
      props.onCountryChange?.(country);
      emitChange(activeValue, country);
    },
    [isDisabled, isReadOnly, props, emitChange, activeValue, dismissPicker],
  );

  const handlePickerKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (isDisabled || isReadOnly || !pickerOpen) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        dismissPicker();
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
    [
      isDisabled,
      isReadOnly,
      pickerOpen,
      dismissPicker,
      filteredCountries,
      activeOptionIndex,
      handleSelectCountry,
    ],
  );

  const handleTriggerKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (event.key === "Escape" && pickerOpen) {
        event.preventDefault();
        closePicker();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (pickerOpen) {
          focusDomElement(searchRef.current);
        } else {
          setActiveOptionIndex(0);
          setPickerOpen(true);
        }
      }
    },
    [isDisabled, isReadOnly, pickerOpen, closePicker],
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

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const monoFontFamily = config.typography.fontFamily.mono.join(", ");

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      gap: 6,
      width: "100%",
      fontFamily,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [fontFamily, props.style]);

  const controlHeight = tokens.controlHeights.md;
  const activeCountry = filteredCountries[activeOptionIndex];
  const fontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const lineHeight = `${String(Math.round(fontSize * 1.4))}px`;

  return (
    <Box ref={assignRootRef} style={rootStyle} testId={props.testId}>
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
          minHeight: controlHeight,
          paddingInline: tokens.spacing["2"] ?? 8,
          gap: tokens.spacing["2"] ?? 8,
          boxSizing: "border-box",
          borderWidth: config.defaults.input.borderless && !isInvalid && !focused ? 0 : undefined,
          animation: shakeAnimation,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <PressablePrimitive
          ariaControls={pickerOpen ? listboxId : undefined}
          ariaExpanded={pickerOpen}
          ariaHasPopup="listbox"
          ariaLabel={`Select country code, current ${selectedCountry.name} ${selectedCountry.dialCode}`}
          disabled={isDisabled || isReadOnly}
          onKeyDown={handleTriggerKeyDown}
          onPress={handleTogglePicker}
          ref={triggerRef}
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
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: schemeTokens.ramps.neutral.step3,
              color: schemeTokens.ramps.neutral.step11,
              fontFamily: monoFontFamily,
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: "0.04em",
              paddingBlock: 2,
              paddingInline: 5,
              borderRadius: tokens.radii.xs,
              lineHeight: "12px",
            }}
          >
            {selectedCountry.flag ?? selectedCountry.code}
          </TextPrimitive>
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize,
              lineHeight,
              fontVariantNumeric: "tabular-nums",
              fontWeight: resolveFontWeight(config.typography.weights.medium),
              color: schemeTokens.ramps.neutral.step12,
            }}
          >
            {selectedCountry.dialCode}
          </TextPrimitive>
          <TextPrimitive
            as="span"
            style={{
              display: "inline-flex",
              alignItems: "center",
              transform: pickerOpen ? "rotate(180deg)" : "rotate(0deg)",
              transition: reducedMotion
                ? undefined
                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
          >
            <Icon name="chevron-down" size={14} />
          </TextPrimitive>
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
            fontFamily,
            fontSize,
            lineHeight,
            fontVariantNumeric: "tabular-nums",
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
            insetInline: 0,
            marginTop: 4,
            zIndex: config.layout.zIndex.dropdown,
            display: "flex",
            flexDirection: "column",
            gap: 6,
            padding: 8,
            transformOrigin: "top center",
            animation: reducedMotion
              ? undefined
              : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          testID={props.testId !== undefined ? `${props.testId}-country-list` : undefined}
          tier="floating"
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingBlock: 6,
              paddingInline: 6,
              borderWidth: 0,
              borderBottomWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.borderSubtle,
            }}
          >
            <Box
              ariaHidden
              style={{
                display: "inline-flex",
                alignItems: "center",
                color: schemeTokens.foregroundMuted,
                flexShrink: 0,
              }}
            >
              <Icon name="search" size={14} />
            </Box>
            <TextInputPrimitive
              ariaActiveDescendant={
                activeCountry !== undefined ? `${listboxId}-${activeCountry.code}` : undefined
              }
              ariaControls={listboxId}
              ariaExpanded
              ariaLabel="Search country"
              inputType="search"
              onChangeText={(nextQuery) => {
                setSearchQuery(nextQuery);
                setActiveOptionIndex(0);
              }}
              onKeyDown={handlePickerKeyDown}
              placeholder={props.searchPlaceholder ?? "Search country or dial code..."}
              ref={searchRef}
              role="combobox"
              style={{
                flex: 1,
                width: "100%",
                minWidth: 0,
                boxSizing: "border-box",
                padding: 0,
                borderWidth: 0,
                outline: "none",
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                backgroundColor: "transparent",
                color: schemeTokens.ramps.neutral.step12,
              }}
              testId={props.testId !== undefined ? `${props.testId}-country-search` : undefined}
              value={searchQuery}
            />
          </Box>

          <Box
            ariaLabel="Countries"
            id={listboxId}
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
                  id={`${listboxId}-${country.code}`}
                  key={country.code}
                  onHoverIn={() => {
                    setActiveOptionIndex(index);
                  }}
                  onPress={() => {
                    handleSelectCountry(country);
                  }}
                  role="option"
                  // Options are reached through the search field (aria-activedescendant),
                  // not by tabbing through every country.
                  tabIndex={-1}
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
                  <Box
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: schemeTokens.ramps.neutral.step3,
                        color: schemeTokens.ramps.neutral.step11,
                        fontFamily: monoFontFamily,
                        fontSize: 10,
                        fontWeight: 600,
                        letterSpacing: "0.04em",
                        paddingBlock: 2,
                        paddingInline: 5,
                        borderRadius: tokens.radii.xs,
                        lineHeight: "12px",
                      }}
                    >
                      {country.flag ?? country.code}
                    </TextPrimitive>
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.sm.fontSize,
                        color: schemeTokens.ramps.neutral.step12,
                      }}
                    >
                      {country.name}
                    </TextPrimitive>
                  </Box>
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily,
                      fontSize: tokens.typography.sm.fontSize,
                      fontVariantNumeric: "tabular-nums",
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
