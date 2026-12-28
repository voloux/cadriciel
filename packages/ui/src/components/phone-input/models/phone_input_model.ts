import { BaseModel, FuzzyMatcher } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PhoneCountry } from "../types/phone_country.js";
import type { PhoneInputState } from "../types/phone_input_state.js";
import type { PhoneInputSyncOptions } from "../types/phone_input_sync_options.js";

export class PhoneInputModel extends BaseModel<PhoneInputState> {
  static readonly FALLBACK_COUNTRY: PhoneCountry = {
    code: "US",
    name: "United States",
    dialCode: "+1",
    flag: "US",
  };

  constructor(initialValue = "", initialCountryCode = "US") {
    super({
      value: initialValue,
      controlledValue: false,
      countryCode: initialCountryCode,
      controlledCountryCode: false,
      pickerOpen: false,
      searchQuery: "",
      activeOptionIndex: 0,
      focused: false,
      disabled: false,
      readOnly: false,
      invalid: false,
    });
  }

  static resolveSelectedCountry(
    countries: readonly PhoneCountry[],
    activeCountryCode: string,
  ): PhoneCountry {
    const match = countries.find((item) => item.code === activeCountryCode);
    if (match !== undefined) {
      return match;
    }
    return countries[0] ?? PhoneInputModel.FALLBACK_COUNTRY;
  }

  static filterCountries(
    countries: readonly PhoneCountry[],
    searchQuery: string,
  ): readonly PhoneCountry[] {
    const trimmed = searchQuery.trim();
    if (trimmed.length === 0) {
      return countries;
    }
    const matches = FuzzyMatcher.fuzzyFilterItems(
      countries,
      trimmed,
      (country) => `${country.name} ${country.code} ${country.dialCode}`,
    );
    return matches.map((entry) => entry.item);
  }

  syncExternal(options: PhoneInputSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextValue =
        options.controlledValue && options.value !== undefined ? options.value : prev.value;
      const nextCountryCode =
        options.controlledCountryCode && options.countryCode !== undefined
          ? options.countryCode
          : prev.countryCode;
      if (
        prev.value === nextValue &&
        prev.controlledValue === options.controlledValue &&
        prev.countryCode === nextCountryCode &&
        prev.controlledCountryCode === options.controlledCountryCode &&
        prev.disabled === options.disabled &&
        prev.readOnly === options.readOnly &&
        prev.invalid === options.invalid
      ) {
        return prev;
      }
      return {
        ...prev,
        value: nextValue,
        controlledValue: options.controlledValue,
        countryCode: nextCountryCode,
        controlledCountryCode: options.controlledCountryCode,
        disabled: options.disabled,
        readOnly: options.readOnly,
        invalid: options.invalid,
      };
    });
  }

  setValue(nextValue: string): void {
    this.updateState((prev) =>
      prev.controlledValue || prev.value === nextValue ? prev : { ...prev, value: nextValue },
    );
  }

  setCountryCode(nextCode: string): void {
    this.updateState((prev) =>
      prev.controlledCountryCode || prev.countryCode === nextCode
        ? prev
        : { ...prev, countryCode: nextCode },
    );
  }

  setPickerOpen(pickerOpen: boolean, resetSearch: boolean, activeOptionIndex = 0): void {
    this.updateState((prev) => ({
      ...prev,
      pickerOpen,
      searchQuery: resetSearch ? "" : prev.searchQuery,
      activeOptionIndex: Math.max(0, activeOptionIndex),
    }));
  }

  setSearchQuery(searchQuery: string): void {
    this.updateState((prev) => ({ ...prev, searchQuery, activeOptionIndex: 0 }));
  }

  setActiveOptionIndex(activeOptionIndex: number): void {
    this.updateState((prev) =>
      prev.activeOptionIndex === activeOptionIndex ? prev : { ...prev, activeOptionIndex },
    );
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }

  deriveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    return "rest";
  }
}
