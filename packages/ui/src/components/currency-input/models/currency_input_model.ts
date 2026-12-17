import { BaseModel } from "@voloux/ui/core";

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
      if (
        prev.minorUnits === nextMinorUnits &&
        prev.controlledMinorUnits === options.controlledMinorUnits &&
        prev.currency === nextCurrency &&
        prev.controlledCurrency === options.controlledCurrency &&
        prev.exponent === options.exponent &&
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
        exponent: options.exponent,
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
    const majorUnitStep = Math.max(1, 10 ** state.exponent);
    this.updateState((prev) => {
      let nextDraftText = prev.draftText;
      if (updateDraft) {
        nextDraftText = prev.focused ? (next / majorUnitStep).toFixed(prev.exponent) : undefined;
      }
      return {
        ...prev,
        minorUnits: prev.controlledMinorUnits ? prev.minorUnits : next,
        draftText: nextDraftText,
      };
    });
    return next;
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
