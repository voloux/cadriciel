import {
  BaseController,
  isComposingKeyEvent,
  PhoneFormatter,
  isBrowserShortcut,
} from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { PhoneInputModel } from "../models/phone_input_model.js";
import { readPhoneEntry } from "../utils/read_phone_entry.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PhoneCountry } from "../types/phone_country.js";
import type { PhoneEntry } from "../types/phone_entry.js";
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

  #commitEntry({ country, formatted }: PhoneEntry): void {
    const { dialCode, code: countryCode } = country;
    this.model.setValue(formatted);
    // Both come from the text that is shown, so that nobody sends another number than they see.
    const { e164, valid } = PhoneFormatter.normalizePhoneE164(formatted, dialCode);
    this.#onChange?.(formatted, e164, { formatted, e164, valid, countryCode, dialCode });
  }

  #changeCountry(country: PhoneCountry): void {
    this.model.setCountryCode(country.code);
    this.#onCountryChange?.(country);
  }

  /** Returns the country whose calling code was typed or pasted, and has left the text. */
  handleInputChange(
    nextText: string,
    selectedCountry: PhoneCountry,
    countries: readonly PhoneCountry[] = [],
  ): PhoneCountry | null {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return null;
    }
    const isCountryFixed = state.controlledCountryCode && this.#onCountryChange === undefined;
    const entry = readPhoneEntry(
      nextText,
      state.value,
      selectedCountry,
      isCountryFixed ? [] : countries,
    );
    const isOtherCountry = entry.country.code !== selectedCountry.code;
    if (isOtherCountry) {
      this.#changeCountry(entry.country);
    }
    // Characters that are not part of a number are dropped.
    if (isOtherCountry || entry.formatted !== state.value) {
      this.#commitEntry(entry);
    }
    return entry.namesCountry ? entry.country : null;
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
    this.dismissPicker(triggerNode);
    if (country.code !== state.countryCode) {
      this.#changeCountry(country);
      this.#commitEntry(readPhoneEntry(state.value, "", country, []));
    }
  }

  handlePickerKeyDown(
    event: { readonly key: string; readonly preventDefault: () => void },
    filteredCountries: readonly PhoneCountry[],
    triggerNode: unknown,
  ): void {
    const state = this.getState();
    if (
      state.disabled ||
      state.readOnly ||
      !state.pickerOpen ||
      isComposingKeyEvent(event) ||
      isBrowserShortcut(event)
    ) {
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
    if (state.disabled || state.readOnly || isBrowserShortcut(event)) {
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
