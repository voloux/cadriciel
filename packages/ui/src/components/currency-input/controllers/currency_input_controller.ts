import { BaseController, CurrencyFormatter, LocaleNumberParser } from "@voloux/ui/core";

import { CurrencyInputModel } from "../models/currency_input_model.js";
import { parseCurrencyToMinorUnits } from "../utils/parse_currency_to_minor_units.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ScrubPointerEvent } from "../../../shared/index.js";
import type { CurrencyInputState } from "../types/currency_input_state.js";
import type { CurrencyInputSyncOptions } from "../types/currency_input_sync_options.js";

export class CurrencyInputController extends BaseController<
  CurrencyInputState,
  CurrencyInputModel
> {
  #onChangeMinorUnits: ((minorUnits: number) => void) | undefined;
  #onCurrencyChange: ((currency: string) => void) | undefined;
  #locale = "en-US";

  setLocale(locale: string): void {
    this.#locale = locale;
  }

  constructor(
    initialMinorUnitsOrModel?: number | CurrencyInputModel,
    initialCurrency = "USD",
    exponent = 2,
    allowNegative = true,
  ) {
    super(
      initialMinorUnitsOrModel instanceof CurrencyInputModel
        ? initialMinorUnitsOrModel
        : new CurrencyInputModel(
            initialMinorUnitsOrModel ?? 0,
            initialCurrency,
            exponent,
            allowNegative,
          ),
    );
  }

  static getUniqueCurrencies(source?: readonly string[]): readonly string[] {
    return CurrencyInputModel.getUniqueCurrencies(source);
  }

  static toScrubEvent(event: {
    readonly pointerId?: number | undefined;
    readonly clientX: number;
    readonly clientY: number;
    readonly currentTarget?: unknown;
  }): ScrubPointerEvent {
    return {
      pointerId: event.pointerId ?? 1,
      clientX: event.clientX,
      clientY: event.clientY,
      shiftKey: "shiftKey" in event && event.shiftKey === true,
      altKey: "altKey" in event && event.altKey === true,
      currentTarget: event.currentTarget,
    };
  }

  static startedOnChildElement(event: object): boolean {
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

  syncOptions(options: CurrencyInputSyncOptions): void {
    this.#onChangeMinorUnits = options.onChangeMinorUnits;
    this.#onCurrencyChange = options.onCurrencyChange;
    this.model.syncExternal(options);
  }

  commitMinorUnits(nextRaw: number): void {
    const next = this.model.setMinorUnits(nextRaw, true);
    this.#onChangeMinorUnits?.(next);
  }

  handleChangeText(nextText: string): void {
    const state = this.getState();
    this.model.setDraftText(nextText);
    let parsed = parseCurrencyToMinorUnits(nextText, state.exponent, state.allowNegative);
    if (parsed === undefined) {
      const localeNum = LocaleNumberParser.parseNumber(nextText, this.#locale);
      if (localeNum !== null) {
        const scaled = Math.round(localeNum * 10 ** state.exponent);
        parsed = state.allowNegative ? scaled : Math.max(0, scaled);
      }
    }
    if (parsed !== undefined) {
      this.model.setMinorUnits(parsed, false);
      this.#onChangeMinorUnits?.(parsed);
    }
  }

  handleFocus(): void {
    const state = this.getState();
    const divisor = 10 ** state.exponent;
    this.model.setFocused(true, (state.minorUnits / divisor).toFixed(state.exponent));
  }

  handleBlur(): void {
    const state = this.getState();
    if (state.draftText !== undefined) {
      const parsed = parseCurrencyToMinorUnits(
        state.draftText,
        state.exponent,
        state.allowNegative,
      );
      // Typing already reported every parsed value; re-emitting an unchanged amount on
      // blur made simply tabbing through the field look like an edit.
      if (parsed !== undefined && parsed !== state.minorUnits) {
        this.model.setMinorUnits(parsed, false);
        this.#onChangeMinorUnits?.(parsed);
      }
    }
    this.model.setFocused(false, undefined);
  }

  handleSelectCurrency(nextCurrency: string): boolean {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return false;
    }
    this.model.setCurrency(nextCurrency);
    this.#onCurrencyChange?.(nextCurrency);
    return true;
  }

  handleKeyDown(
    event: {
      readonly key: string;
      readonly shiftKey: boolean;
      readonly preventDefault: () => void;
    },
    coarseMultiplier: number,
  ): "boundary" | "selection" | null {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return null;
    }
    if (
      event.key !== "ArrowUp" &&
      event.key !== "ArrowDown" &&
      event.key !== "PageUp" &&
      event.key !== "PageDown"
    ) {
      return null;
    }
    event.preventDefault();
    const majorUnitStep = Math.max(1, 10 ** state.exponent);
    const isUp = event.key === "ArrowUp" || event.key === "PageUp";
    const direction = isUp ? 1 : -1;
    const isCoarse = event.shiftKey || event.key === "PageUp" || event.key === "PageDown";
    const multiplier = isCoarse ? coarseMultiplier : 1;
    const rawNext = state.minorUnits + direction * majorUnitStep * multiplier;
    const next = state.allowNegative ? Math.trunc(rawNext) : Math.max(0, Math.trunc(rawNext));
    if (next === state.minorUnits) {
      return "boundary";
    }
    this.commitMinorUnits(next);
    return !state.allowNegative && next === 0 ? "boundary" : "selection";
  }

  handleHoverIn(): void {
    if (!this.getState().disabled) {
      this.model.setHovered(true);
    }
  }

  handleHoverOut(): void {
    this.model.setHovered(false);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }

  formatDisplay(locale: string): string {
    const state = this.getState();
    return CurrencyFormatter.formatCurrencyMinorUnits({
      minorUnits: state.minorUnits,
      currency: state.currency,
      locale,
      minorUnitExponent: state.exponent,
    });
  }
}
