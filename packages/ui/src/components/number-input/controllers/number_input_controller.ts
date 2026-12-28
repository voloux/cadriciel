import { BaseController, LocaleNumberParser } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { NumberInputModel } from "../models/number_input_model.js";
import { clampNumericValue } from "../utils/clamp_numeric_value.js";
import { parseNumericDraft } from "../utils/parse_numeric_draft.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ScrubPointerEvent } from "../../../shared/index.js";
import type { NumberInputState } from "../types/number_input_state.js";
import type { NumberInputSyncOptions } from "../types/number_input_sync_options.js";
import type { NumberStepOutcome } from "../types/number_step_outcome.js";

export class NumberInputController extends BaseController<NumberInputState, NumberInputModel> {
  #onChange: ((value: number) => void) | undefined;
  #onFocus: (() => void) | undefined;
  #onBlur: (() => void) | undefined;

  constructor(
    initialValueOrModel?: number | NumberInputModel,
    min?: number,
    max?: number,
    step = 1,
    precision?: number,
    controlled = false,
  ) {
    super(
      initialValueOrModel instanceof NumberInputModel
        ? initialValueOrModel
        : new NumberInputModel(initialValueOrModel ?? 0, min, max, step, precision, controlled),
    );
  }

  /** The most that every engine accepts; the display never rounds a value on its own. */
  static readonly #MAX_FRACTION_DIGITS = 20;

  #locale = "en-US";

  static formatDisplay(
    value: number,
    precision: number | undefined,
    locale?: string,
    useGrouping = true,
  ): string {
    if (locale !== undefined && locale.length > 0) {
      return LocaleNumberParser.formatNumber(value, locale, {
        minimumFractionDigits: precision,
        maximumFractionDigits: precision ?? NumberInputController.#MAX_FRACTION_DIGITS,
        useGrouping,
      });
    }
    return NumberInputModel.formatDisplay(value, precision);
  }

  setLocale(locale: string): void {
    this.#locale = locale;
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

  static syncSpinbuttonAriaAttributes(
    node: unknown,
    currentNumber: number,
    min: number | undefined,
    max: number | undefined,
  ): void {
    if (!NumberInputController.#isAttributeTarget(node)) {
      return;
    }
    node.setAttribute("aria-valuenow", String(currentNumber));
    if (min !== undefined) {
      node.setAttribute("aria-valuemin", String(min));
    } else {
      node.removeAttribute("aria-valuemin");
    }
    if (max !== undefined) {
      node.setAttribute("aria-valuemax", String(max));
    } else {
      node.removeAttribute("aria-valuemax");
    }
  }

  static #isAttributeTarget(
    value: unknown,
  ): value is {
    readonly setAttribute: (name: string, value: string) => void;
    readonly removeAttribute: (name: string) => void;
  } {
    return (
      typeof value === "object" &&
      value !== null &&
      "setAttribute" in value &&
      typeof value.setAttribute === "function" &&
      "removeAttribute" in value &&
      typeof value.removeAttribute === "function"
    );
  }

  syncOptions(options: NumberInputSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onFocus = options.onFocus;
    this.#onBlur = options.onBlur;
    this.model.syncExternal(options);
  }

  commitValue(nextRaw: number): number {
    const state = this.getState();
    const clamped = clampNumericValue(nextRaw, state.min, state.max, state.precision);
    this.model.setValue(clamped, true);
    if (clamped !== state.value) {
      this.#onChange?.(clamped);
    }
    return clamped;
  }

  stepBy(direction: 1 | -1, multiplier: number): NumberStepOutcome {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return { kind: "noop", direction };
    }
    const nextRaw = state.value + direction * state.step * multiplier;
    const clamped = clampNumericValue(nextRaw, state.min, state.max, state.precision);
    if (clamped === state.value) {
      return { kind: "clamped-limit", direction };
    }
    this.commitValue(nextRaw);
    if (
      (state.min !== undefined && clamped <= state.min) ||
      (state.max !== undefined && clamped >= state.max)
    ) {
      return { kind: "hit-limit", direction };
    }
    return { kind: "stepped", direction };
  }

  #parse(text: string): number | null {
    return (
      parseNumericDraft(text, this.#locale) ?? LocaleNumberParser.parseNumber(text, this.#locale)
    );
  }

  handleChangeText(nextText: string): void {
    this.model.setDraftText(nextText);
    const parsed = this.#parse(nextText);
    if (parsed !== null && parsed !== this.getState().value) {
      this.model.setValue(parsed, false);
      this.#onChange?.(parsed);
    }
  }

  handleFocus(): void {
    this.model.setFocused(true);
    this.#onFocus?.();
  }

  handleBlur(inputNode?: unknown): void {
    this.model.setFocused(false);
    if (DomInteractionController.hasLostFocus(inputNode)) {
      this.#settleDraft();
    }
    this.#onBlur?.();
  }

  #settleDraft(): void {
    const state = this.getState();
    if (state.draftText !== undefined) {
      const parsed = this.#parse(state.draftText);
      if (parsed !== null) {
        this.commitValue(parsed);
      } else {
        this.model.setDraftText(undefined);
      }
    } else {
      const clamped = clampNumericValue(state.value, state.min, state.max, state.precision);
      if (clamped !== state.value) {
        this.commitValue(clamped);
      }
    }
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

  canDecrement(): boolean {
    return this.model.canDecrement();
  }

  canIncrement(): boolean {
    return this.model.canIncrement();
  }
}
