import { BaseModel, CurrencyFormatter, LocaleNumberParser } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { CurrencyInputState } from "../types/currency_input_state.js";
import type { CurrencyInputSyncOptions } from "../types/currency_input_sync_options.js";

export class CurrencyInputModel extends BaseModel<CurrencyInputState> {
  constructor(initialMinorUnits = 0, initialCurrency = "USD", exponent = 2, allowNegative = true) {
    super({
      minorUnits: Math.trunc(initialMinorUnits),
      controlledMinorUnits: false,
      currency: initialCurrency,
      controlledCurrency: false,
      draftText: undefined,
      focused: false,
      hovered: false,
      disabled: false,
      readOnly: false,
      invalid: false,
      exponent,
      allowNegative,
      locale: "en-US",
    });
  }

  /** What is in the field when somebody starts to edit it: nothing yet, if there is no amount. */
  static formatDraft(state: CurrencyInputState, minorUnits: number): string {
    return minorUnits === 0 ? "" : CurrencyInputModel.formatPlain(state, minorUnits);
  }

  /** The amount as somebody types it in this language, such as "1234,50" in German. */
  static formatPlain(
    state: Pick<CurrencyInputState, "exponent" | "locale">,
    minorUnits: number,
  ): string {
    return LocaleNumberParser.formatNumber(minorUnits / 10 ** state.exponent, state.locale, {
      minimumFractionDigits: state.exponent,
      maximumFractionDigits: state.exponent,
      useGrouping: false,
    });
  }

  static getUniqueCurrencies(source?: readonly string[]): readonly string[] {
    const list: string[] = [];
    const seen = new Set<string>();
    for (const code of source ?? []) {
      if (code.length > 0 && !seen.has(code)) {
        seen.add(code);
        list.push(code);
      }
    }
    return list;
  }

  syncExternal(options: CurrencyInputSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextMinorUnits =
        options.controlledMinorUnits && options.minorUnits !== undefined
          ? Math.trunc(options.minorUnits)
          : prev.minorUnits;
      const nextCurrency =
        options.controlledCurrency && options.currency !== undefined
          ? options.currency
          : prev.currency;
      const nextExponent =
        options.exponent ?? CurrencyFormatter.resolveMinorUnitExponent(nextCurrency);
      if (
        prev.minorUnits === nextMinorUnits &&
        prev.controlledMinorUnits === options.controlledMinorUnits &&
        prev.currency === nextCurrency &&
        prev.controlledCurrency === options.controlledCurrency &&
        prev.exponent === nextExponent &&
        prev.allowNegative === options.allowNegative &&
        prev.disabled === options.disabled &&
        prev.readOnly === options.readOnly &&
        prev.invalid === options.invalid
      ) {
        return prev;
      }
      return {
        ...prev,
        minorUnits: nextMinorUnits,
        controlledMinorUnits: options.controlledMinorUnits,
        currency: nextCurrency,
        controlledCurrency: options.controlledCurrency,
        exponent: nextExponent,
        allowNegative: options.allowNegative,
        disabled: options.disabled,
        readOnly: options.readOnly,
        invalid: options.invalid,
      };
    });
  }

  setMinorUnits(nextRaw: number, updateDraft: boolean): number {
    const state = this.getState();
    const truncated = Math.trunc(nextRaw);
    const next = state.allowNegative ? truncated : Math.max(0, truncated);
    this.updateState((prev) => {
      let nextDraftText = prev.draftText;
      if (updateDraft) {
        nextDraftText = prev.focused ? CurrencyInputModel.formatDraft(prev, next) : undefined;
      }
      return {
        ...prev,
        minorUnits: prev.controlledMinorUnits ? prev.minorUnits : next,
        draftText: nextDraftText,
      };
    });
    return next;
  }

  setLocale(locale: string): void {
    this.syncStateSilent((prev) => (prev.locale === locale ? prev : { ...prev, locale }));
  }

  setDraftText(draftText: string | undefined): void {
    this.updateState((prev) => (prev.draftText === draftText ? prev : { ...prev, draftText }));
  }

  setCurrency(nextCurrency: string): void {
    this.updateState((prev) =>
      prev.controlledCurrency || prev.currency === nextCurrency
        ? prev
        : { ...prev, currency: nextCurrency },
    );
  }

  setFocused(focused: boolean, nextDraftText?: string): void {
    this.updateState((prev) => ({ ...prev, focused, draftText: nextDraftText }));
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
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
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }
}
