import { BaseController, PhoneFormatter } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { PhoneInputModel } from "../models/phone_input_model.js";
import { formatPhoneDisplay } from "../utils/format_phone_display.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PhoneCountry } from "../types/phone_country.js";
import type { PhoneInputChange } from "../types/phone_input_change.js";
import type { PhoneInputState } from "../types/phone_input_state.js";
import type { PhoneInputSyncOptions } from "../types/phone_input_sync_options.js";

export class PhoneInputController extends BaseController<PhoneInputState, PhoneInputModel> {
  static readonly FALLBACK_COUNTRY = PhoneInputModel.FALLBACK_COUNTRY;

  #onChange:
    | ((formatted: string, e164: string | null, details: PhoneInputChange) => void)
    | undefined;
  #onCountryChange: ((country: PhoneCountry) => void) | undefined;

  constructor(initialValueOrModel?: string | PhoneInputModel, initialCountryCode = "US") {
    super(
      initialValueOrModel instanceof PhoneInputModel
        ? initialValueOrModel
        : new PhoneInputModel(initialValueOrModel ?? "", initialCountryCode),
    );
  }

  static resolveSelectedCountry(
    countries: readonly PhoneCountry[],
    activeCountryCode: string,
  ): PhoneCountry {
    return PhoneInputModel.resolveSelectedCountry(countries, activeCountryCode);
  }

  static filterCountries(
    countries: readonly PhoneCountry[],
    searchQuery: string,
  ): readonly PhoneCountry[] {
    return PhoneInputModel.filterCountries(countries, searchQuery);
  }

  syncOptions(options: PhoneInputSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onCountryChange = options.onCountryChange;
    this.model.syncExternal(options);
  }

  emitChange(rawInput: string, country: PhoneCountry): void {
    const formatted = formatPhoneDisplay(rawInput, country.dialCode);
    this.model.setValue(formatted);
    const normalized = PhoneFormatter.normalizePhoneE164(rawInput, country.dialCode);
    this.#onChange?.(formatted, normalized.e164, {
      formatted,
      e164: normalized.e164,
      valid: normalized.valid,
      countryCode: country.code,
      dialCode: country.dialCode,
    });
  }

  handleInputChange(nextText: string, selectedCountry: PhoneCountry): void {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    // Characters that are not part of a number are dropped.
    if (formatPhoneDisplay(nextText, selectedCountry.dialCode) !== state.value) {
      this.emitChange(nextText, selectedCountry);
    }
  }

  closePicker(): void {
    this.model.setPickerOpen(false, true);
  }

  dismissPicker(triggerNode: unknown): void {
    this.closePicker();
    DomInteractionController.focusDomElement(triggerNode);
  }

  /** The picker opens at the selected country, whose position is `selectedIndex`. */
  handleTogglePicker(selectedIndex = 0): void {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    this.model.setPickerOpen(!state.pickerOpen, false, selectedIndex);
  }

  handleSelectCountry(country: PhoneCountry, triggerNode: unknown): void {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    this.model.setCountryCode(country.code);
    this.dismissPicker(triggerNode);
    if (country.code === state.countryCode) {
      return;
    }
    this.#onCountryChange?.(country);
    this.emitChange(state.value, country);
  }

  handlePickerKeyDown(
    event: { readonly key: string; readonly preventDefault: () => void },
    filteredCountries: readonly PhoneCountry[],
    triggerNode: unknown,
  ): void {
    const state = this.getState();
    if (state.disabled || state.readOnly || !state.pickerOpen) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      this.dismissPicker(triggerNode);
      return;
    }
    if (event.key === "ArrowDown") {
      if (filteredCountries.length > 0) {
        event.preventDefault();
        this.model.setActiveOptionIndex((state.activeOptionIndex + 1) % filteredCountries.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      if (filteredCountries.length > 0) {
        event.preventDefault();
        const nextIndex =
          state.activeOptionIndex <= 0 ? filteredCountries.length - 1 : state.activeOptionIndex - 1;
        this.model.setActiveOptionIndex(nextIndex);
      }
      return;
    }
    if (event.key === "Enter") {
      const chosen = filteredCountries[state.activeOptionIndex];
      if (chosen !== undefined) {
        event.preventDefault();
        this.handleSelectCountry(chosen, triggerNode);
      }
    }
  }

  handleTriggerKeyDown(
    event: { readonly key: string; readonly preventDefault: () => void },
    searchNode: unknown,
    selectedIndex = 0,
  ): void {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    if (event.key === "Escape" && state.pickerOpen) {
      event.preventDefault();
      this.closePicker();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (state.pickerOpen) {
        DomInteractionController.focusDomElement(searchNode);
      } else {
        this.model.setPickerOpen(true, false, selectedIndex);
      }
    }
  }

  setSearchQuery(nextQuery: string): void {
    this.model.setSearchQuery(nextQuery);
  }

  setActiveOptionIndex(index: number): void {
    this.model.setActiveOptionIndex(index);
  }

  handleFocus(): void {
    this.model.setFocused(true);
  }

  handleBlur(): void {
    this.model.setFocused(false);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }
}
