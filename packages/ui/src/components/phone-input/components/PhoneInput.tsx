import { useCallback, useContext, useEffect, useId, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  MicroTextStyleResolver,
} from "../../../shared/index.js";
import { FormFieldContext } from "../../form-field/index.js";
import { defaultPhoneCountries } from "../constants/default_phone_countries.js";
import { PhoneInputController } from "../controllers/phone_input_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PhoneCountry } from "../types/phone_country.js";
import type { PhoneInputProps } from "../types/phone_input_props.js";
import type { PhoneInputState } from "../types/phone_input_state.js";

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

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isControlledValue = props.value !== undefined;
  const isControlledCountryCode = props.countryCode !== undefined;

  const [state, controller] = useMvcController<PhoneInputState, PhoneInputController>(
    () =>
      new PhoneInputController(
        props.value ?? props.defaultValue ?? "",
        props.countryCode ??
          props.defaultCountryCode ??
          countries[0]?.code ??
          PhoneInputController.FALLBACK_COUNTRY.code,
      ),
    (instance) => {
      instance.syncOptions({
        controlledValue: isControlledValue,
        value: props.value,
        controlledCountryCode: isControlledCountryCode,
        countryCode: props.countryCode,
        disabled: isDisabled,
        readOnly: isReadOnly,
        invalid: isInvalid,
        onChange: props.onChange,
        onCountryChange: props.onCountryChange,
      });
    },
  );

  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const inputId = props.id ?? formField?.fieldId ?? `vx-phone-input-${generatedId}`;
  const listboxId = `${inputId}-countries`;
  const describedBy = formField?.describedBy;

  const activeValue = state.value;
  const activeCountryCode = state.countryCode;
  const { pickerOpen, searchQuery, activeOptionIndex, focused } = state;

  const selectedCountry = useMemo(
    (): PhoneCountry => PhoneInputController.resolveSelectedCountry(countries, activeCountryCode),
    [countries, activeCountryCode],
  );

  const filteredCountries = useMemo(
    (): readonly PhoneCountry[] => PhoneInputController.filterCountries(countries, searchQuery),
    [countries, searchQuery],
  );

  const handleInputChange = useCallback(
    (nextText: string): void => {
      controller.handleInputChange(nextText, selectedCountry);
    },
    [controller, selectedCountry],
  );

  const closePicker = useCallback((): void => {
    controller.closePicker();
  }, [controller]);

  useOutsidePress(containerRef, closePicker, pickerOpen);

  // Opening the picker moves focus to its search field so the keyboard can filter and
  // arrow through countries; before, focus stayed on the trigger outside the popup.
  useEffect(() => {
    if (pickerOpen) {
      DomInteractionController.focusDomElement(searchRef.current);
    }
  }, [pickerOpen]);

  const handleTogglePicker = useCallback((): void => {
    controller.handleTogglePicker();
  }, [controller]);

  const handleSelectCountry = useCallback(
    (country: PhoneCountry): void => {
      controller.handleSelectCountry(country, triggerRef.current);
    },
    [controller],
  );

  const handlePickerKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      controller.handlePickerKeyDown(event, filteredCountries, triggerRef.current);
    },
    [controller, filteredCountries],
  );

  const handleTriggerKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      controller.handleTriggerKeyDown(event, searchRef.current);
    },
    [controller],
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
    controller.handleFocus();
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
  }, [controller]);

  const surfaceState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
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
        fill={fieldFill}
        focused={focused}
        invalid={isInvalid}
        radius={InputSurfaceStyleResolver.resolveRadius(tokens, config.defaults.input.shape)}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: controlHeight,
          paddingInline: tokens.spacing["2"] ?? 8,
          gap: tokens.spacing["2"] ?? 8,
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          animation: shakeAnimation,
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
            borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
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
              backgroundColor: TonalFillResolver.resolve(fieldTokens),
              color: fieldTokens.foregroundMuted,
              fontFamily: monoFontFamily,
              ...MicroTextStyleResolver.resolve(tokens),
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
              letterSpacing: "0.04em",
              paddingBlock: 2,
              paddingInline: 5,
              borderRadius: tokens.radii.xs,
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
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
              color: fieldTokens.foreground,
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
          style={{
            width: BorderStyleResolver.resolveWidth(tokens),
            height: 20,
            flexShrink: 0,
            backgroundColor: fieldTokens.borderSubtle,
          }}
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
            color: fieldTokens.foreground,
          }}
          testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
          value={activeValue}
        />
      </SurfaceFrame>

      {pickerOpen ? (
        <SurfaceFrame
          emphasis="soft"
          radius={ComponentTokenOverrideResolver.resolveRadius(
            tokens,
            "popoverRadius",
            tokens.radii.md,
          )}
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
              borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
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
                controller.setSearchQuery(nextQuery);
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
                color: schemeTokens.foreground,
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
                    controller.setActiveOptionIndex(index);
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
                    borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
                      tokens,
                      "popoverRadius",
                      tokens.radii.md,
                      8,
                    ),
                    borderWidth: 0,
                    backgroundColor:
                      isSelected || isHighlighted
                        ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
                        : "transparent",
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
                        backgroundColor: TonalFillResolver.resolve(schemeTokens),
                        color: schemeTokens.foregroundMuted,
                        fontFamily: monoFontFamily,
                        ...MicroTextStyleResolver.resolve(tokens),
                        fontWeight: FontWeightStyleResolver.resolve(
                          config.typography.weights.semibold,
                        ),
                        letterSpacing: "0.04em",
                        paddingBlock: 2,
                        paddingInline: 5,
                        borderRadius: tokens.radii.xs,
                      }}
                    >
                      {country.flag ?? country.code}
                    </TextPrimitive>
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.sm.fontSize,
                        color: schemeTokens.foreground,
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
                      color: schemeTokens.foregroundMuted,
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
