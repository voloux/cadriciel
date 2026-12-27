import { BaseController, CurrencyFormatter, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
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
  /** What the field showed when somebody chose another currency in it. */
  #chosen: Pick<CurrencyInputState, "currency" | "exponent" | "minorUnits"> | undefined;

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
    readonly button?: number | undefined;
    readonly clientX: number;
    readonly clientY: number;
    readonly currentTarget?: unknown;
  }): ScrubPointerEvent {
    return {
      pointerId: event.pointerId ?? 1,
      button: event.button,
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

  setLocale(locale: string): void {
    this.model.setLocale(locale);
  }

  commitMinorUnits(nextRaw: number): void {
    const { minorUnits } = this.getState();
    const next = this.model.setMinorUnits(nextRaw, true);
    if (next !== minorUnits) {
      this.#onChangeMinorUnits?.(next);
    }
  }

  handleChangeText(nextText: string): void {
    this.model.setDraftText(nextText);
    const parsed = this.#parse(nextText);
    if (parsed !== undefined && parsed !== this.getState().minorUnits) {
      this.model.setMinorUnits(parsed, false);
      this.#onChangeMinorUnits?.(parsed);
    }
  }

  handleFocus(): void {
    const state = this.getState();
    // A text is only there when the focus comes back together with the window.
    const draftText = state.draftText ?? CurrencyInputModel.formatDraft(state, state.minorUnits);
    this.model.setFocused(true, draftText);
  }

  handleBlur(inputNode?: unknown): void {
    const state = this.getState();
    if (!DomInteractionController.hasLostFocus(inputNode)) {
      this.model.setFocused(false, state.draftText);
      return;
    }
    if (state.draftText !== undefined) {
      const parsed = this.#parse(state.draftText);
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
    const { currency, disabled, readOnly, minorUnits, exponent } = this.getState();
    if (disabled || readOnly || nextCurrency === currency) {
      return false;
    }
    this.#chosen = { currency: nextCurrency, minorUnits, exponent };
    this.model.setCurrency(nextCurrency);
    this.#onCurrencyChange?.(nextCurrency);
    return true;
  }

  /**
   * Keeps the amount once a currency that was chosen in the field is shown: 1250 cents become 13
   * yen. Amounts that the app has changed together with the currency stay as they are. Returns the
   * new minor units, or `undefined` when nothing has changed.
   */
  settleChosenCurrency(): number | undefined {
    const { currency, minorUnits, exponent } = this.getState();
    const chosen = this.#chosen;
    if (chosen === undefined || chosen.currency !== currency) {
      return undefined;
    }
    this.#chosen = undefined;
    if (chosen.minorUnits !== minorUnits || chosen.exponent === exponent) {
      return undefined;
    }
    const nextMinorUnits = Math.round(minorUnits * 10 ** (exponent - chosen.exponent));
    this.commitMinorUnits(nextMinorUnits);
    return nextMinorUnits;
  }

  #parse(text: string): number | undefined {
    const { exponent, allowNegative, locale } = this.getState();
    return parseCurrencyToMinorUnits(text, exponent, allowNegative, locale);
  }

  /** Shown in an empty field, such as "0.00". */
  formatPlaceholder(): string {
    return CurrencyInputModel.formatPlain(this.getState(), 0);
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
    if (state.disabled || state.readOnly || isBrowserShortcut(event)) {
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
