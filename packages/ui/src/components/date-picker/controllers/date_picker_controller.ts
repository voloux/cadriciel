import {
  BrowserNodeGuard,
  LocaleNumberParser,
  TemporalController,
  isBrowserShortcut,
} from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { formatIsoDate, parseIsoDate } from "../../calendar/index.js";
import { dateYearRange } from "../constants/date_year_range.js";
import { DatePickerModel } from "../models/date_picker_model.js";
import { formatDateParts } from "../utils/format_date_parts.js";
import { limitDateParts } from "../utils/limit_date_parts.js";
import { parseDateSegment } from "../utils/parse_date_segment.js";
import { resolveMonthLength } from "../utils/resolve_month_length.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { DateParts } from "../types/date_parts.js";
import type { DatePickerKeyEvent } from "../types/date_picker_key_event.js";
import type { DatePickerModelOptions } from "../types/date_picker_model_options.js";
import type { DatePickerState } from "../types/date_picker_state.js";
import type { DateSegment } from "../types/date_segment.js";

export class DatePickerController extends TemporalController<DatePickerModel> {
  /** The digits of a part that can take more of them. */
  #typed: { readonly segment: DateSegment; readonly digits: string } | null = null;
  /** Whether people have typed into the text field since it got the focus. */
  #hasTypedText = false;

  constructor(modelOrOptions: DatePickerModel | DatePickerModelOptions = {}) {
    super(
      modelOrOptions instanceof DatePickerModel
        ? modelOrOptions
        : new DatePickerModel(modelOrOptions),
    );
  }

  /** The next or previous number from 1 to `last`. After the last one, the first follows. */
  static #stepInCircle(part: number | null, step: -1 | 1, last: number): number {
    if (step === 1) {
      return part === null || part >= last ? 1 : part + 1;
    }
    return part === null || part <= 1 || part > last ? last : part - 1;
  }

  override getState(): Readonly<DatePickerState> {
    return this.model.getState();
  }

  getParts(): DateParts {
    return this.model.getParts();
  }

  syncOptions(options: DatePickerModelOptions): void {
    this.model.syncOptions(options);
  }

  isDateDisabled(isoDate: string): boolean {
    return this.model.isDateDisabled(isoDate);
  }

  commitDate(nextValue: string | null, onChange?: (isoDate: string | null) => void): boolean {
    if (nextValue !== null && this.model.isDateDisabled(nextValue)) {
      return false;
    }
    const isNew = this.model.getState().selectedIso !== nextValue;
    this.model.setSelectedIso(nextValue);
    if (isNew) {
      onChange?.(nextValue);
    }
    return true;
  }

  handleTextChange(
    nextText: string,
    context: {
      readonly disabled: boolean;
      readonly readOnly: boolean;
      readonly onChange?: ((isoDate: string | null) => void) | undefined;
    },
  ): void {
    if (context.disabled || context.readOnly) {
      return;
    }
    this.#hasTypedText = true;
    this.model.setDraftText(nextText);
    const trimmed = nextText.trim();
    if (trimmed.length === 0) {
      this.commitDate(null, context.onChange);
      return;
    }
    const parsed = parseIsoDate(trimmed);
    if (parsed !== null) {
      this.commitDate(formatIsoDate(parsed.year, parsed.month, parsed.day), context.onChange);
    }
  }

  handleSelectDate(
    isoDate: string,
    context: {
      readonly disabled: boolean;
      readonly readOnly: boolean;
      readonly returnNode: unknown;
      readonly onChange?: ((isoDate: string | null) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (context.disabled || context.readOnly) {
      return;
    }
    context.onHaptic?.("selection");
    this.commitDate(isoDate, context.onChange);
    this.model.setOpen(false);
    DomInteractionController.focusDomElement(context.returnNode);
  }

  handleToday(context: {
    readonly disabled: boolean;
    readonly readOnly: boolean;
    readonly returnNode: unknown;
    readonly onChange?: ((isoDate: string | null) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (context.disabled || context.readOnly) {
      return;
    }
    context.onHaptic?.("selection");
    this.commitDate(this.model.readToday(), context.onChange);
    this.model.setOpen(false);
    DomInteractionController.focusDomElement(context.returnNode);
  }

  handleClear(context: {
    readonly disabled: boolean;
    readonly readOnly: boolean;
    readonly returnNode: unknown;
    readonly onChange?: ((isoDate: string | null) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (context.disabled || context.readOnly) {
      return;
    }
    context.onHaptic?.("impactLight");
    this.commitDate(null, context.onChange);
    this.model.setOpen(false);
    DomInteractionController.focusDomElement(context.returnNode);
  }

  openOverlay(): void {
    this.model.openAtSelection();
  }

  closeOverlay(): void {
    this.model.closeAndClearDraft();
  }

  /** Closes the calendar after a press beside it. What is typed stays until the field is left. */
  dismissOverlay(): void {
    this.model.setOpen(false);
  }

  handleToggle(context: {
    readonly disabled: boolean;
    readonly readOnly: boolean;
    readonly triggerNode?: unknown;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (context.disabled || context.readOnly) {
      return;
    }
    context.onHaptic?.("impactLight");
    if (this.model.getState().open) {
      this.closeOverlay();
      // The calendar had the focus, and Safari does not give it to a button that is clicked.
      DomInteractionController.focusDomElement(context.triggerNode);
    } else {
      this.openOverlay();
    }
  }

  handleKeyDown(
    event: DatePickerKeyEvent,
    context: { readonly disabled: boolean; readonly readOnly: boolean },
  ): void {
    if (context.disabled || context.readOnly || isBrowserShortcut(event)) {
      return;
    }
    const { open } = this.model.getState();
    if (event.key === "Escape" && open) {
      event.preventDefault();
      this.closeOverlay();
      return;
    }
    if (event.key === "Enter" && this.#hasTypedText) {
      // The date is typed, so there is nothing left to choose.
      this.#hasTypedText = false;
      return;
    }
    if ((event.key === "ArrowDown" || event.key === "Enter") && !open) {
      event.preventDefault();
      this.openOverlay();
    }
  }

  handleTriggerKeyDown(
    event: DatePickerKeyEvent,
    context: { readonly disabled: boolean; readonly readOnly: boolean },
  ): void {
    if (event.key !== "Enter") {
      this.handleKeyDown(event, context);
    }
  }

  handleSegmentKeyDown(
    segment: DateSegment,
    event: DatePickerKeyEvent,
    context: {
      readonly disabled: boolean;
      readonly readOnly: boolean;
      readonly isRtl: boolean;
      readonly moveFocus: (step: -1 | 1) => void;
      readonly onChange?: ((isoDate: string | null) => void) | undefined;
    },
  ): void {
    if (context.disabled || context.readOnly || isBrowserShortcut(event)) {
      return;
    }
    const { key } = event;
    if (key === "Enter" || key === "Escape") {
      if (key === "Enter") {
        this.#settleParts(context.onChange);
      }
      this.handleKeyDown(event, context);
      return;
    }
    const digit = LocaleNumberParser.normalizeUnicodeDigits(key);
    if (/^[0-9]$/u.test(digit)) {
      event.preventDefault();
      this.#typeDigit(segment, digit, context);
    } else if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      context.moveFocus((key === "ArrowRight") === context.isRtl ? -1 : 1);
    } else if (key === "ArrowUp" || key === "ArrowDown") {
      event.preventDefault();
      this.#stepPart(segment, key === "ArrowUp" ? 1 : -1, context.onChange);
    } else if (key === "Backspace" || key === "Delete") {
      event.preventDefault();
      this.#updateParts({ ...this.#takeTypedParts(), [segment]: null }, context.onChange);
    }
  }

  /** A part of the date lost the focus, to another part or to something beside the field. */
  handleSegmentsBlur(
    event: {
      readonly target?: unknown;
      readonly currentTarget?: unknown;
      readonly relatedTarget?: unknown;
    },
    onChange?: (isoDate: string | null) => void,
  ): void {
    const { target, currentTarget, relatedTarget } = event;
    if (
      BrowserNodeGuard.isNode(currentTarget) &&
      BrowserNodeGuard.isNode(relatedTarget) &&
      currentTarget.contains(relatedTarget)
    ) {
      this.#finishTyping(onChange);
      return;
    }
    this.model.setInputFocused(false);
    if (DomInteractionController.hasLostFocus(target)) {
      this.#settleParts(onChange);
    }
  }

  handlePopoverKeyDown(event: DatePickerKeyEvent, returnNode: unknown): void {
    if (event.key === "Escape") {
      event.preventDefault();
      this.closeOverlay();
      DomInteractionController.focusDomElement(returnNode);
    }
  }

  handleCalendarMonthChange(nextYear: number, nextMonth: number): void {
    this.model.setViewMonth(nextYear, nextMonth);
  }

  blurInput(inputNode?: unknown): void {
    this.model.setInputFocused(false);
    if (DomInteractionController.hasLostFocus(inputNode)) {
      this.model.setDraftText(null);
    }
  }

  setInputFocused(focused: boolean): void {
    this.#hasTypedText = false;
    this.model.setInputFocused(focused);
  }

  setTriggerHovered(hovered: boolean): void {
    this.model.setTriggerHovered(hovered);
  }

  setTriggerFocused(focused: boolean): void {
    this.model.setTriggerFocused(focused);
  }

  #typeDigit(
    segment: DateSegment,
    digit: string,
    context: {
      readonly moveFocus: (step: -1 | 1) => void;
      readonly onChange?: ((isoDate: string | null) => void) | undefined;
    },
  ): void {
    const digits = `${this.#typed?.segment === segment ? this.#typed.digits : ""}${digit}`;
    const typed = Number(digits);
    this.#typed = { segment, digits };
    if (
      digits.length === (segment === "year" ? 4 : 2) ||
      (segment === "month" && typed > 1) ||
      (segment === "day" && typed > 3)
    ) {
      this.#finishTyping(context.onChange);
      context.moveFocus(1);
      return;
    }
    this.model.setDraftParts({ ...this.model.getParts(), [segment]: typed });
  }

  #stepPart(
    segment: DateSegment,
    step: -1 | 1,
    onChange: ((isoDate: string | null) => void) | undefined,
  ): void {
    const parts = this.#takeTypedParts();
    const next =
      segment === "year"
        ? this.#stepYear(parts.year, step)
        : DatePickerController.#stepInCircle(
            parts[segment],
            step,
            segment === "month" ? 12 : resolveMonthLength(parts),
          );
    this.#updateParts(limitDateParts({ ...parts, [segment]: next }), onChange);
  }

  #stepYear(year: number | null, step: -1 | 1): number {
    return year === null
      ? this.#getCurrentYear()
      : Math.max(dateYearRange.min, Math.min(dateYearRange.max, year + step));
  }

  #finishTyping(onChange: ((isoDate: string | null) => void) | undefined): void {
    if (this.#typed !== null) {
      this.#updateParts(this.#takeTypedParts(), onChange);
    }
  }

  /** Ends the typing. Returns all parts, with the one that was typed as far as it exists. */
  #takeTypedParts(): DateParts {
    const parts = this.model.getParts();
    const typed = this.#typed;
    this.#typed = null;
    return typed === null
      ? parts
      : {
          ...parts,
          [typed.segment]: parseDateSegment(typed.segment, typed.digits, this.#getCurrentYear()),
        };
  }

  /** Takes the parts as the new date once they make up one, or once they are all removed. */
  #updateParts(parts: DateParts, onChange: ((isoDate: string | null) => void) | undefined): void {
    const isoDate = formatDateParts(parts);
    if (isoDate !== null && this.commitDate(isoDate, onChange)) {
      return;
    }
    if (parts.year === null && parts.month === null && parts.day === null) {
      this.commitDate(null, onChange);
    }
    this.model.setDraftParts(parts);
  }

  /** Ends the entry: takes a date that is complete, and shows the present date otherwise. */
  #settleParts(onChange: ((isoDate: string | null) => void) | undefined): void {
    const isoDate = formatDateParts(limitDateParts(this.#takeTypedParts()));
    if (this.model.getState().draftParts !== null && isoDate !== null) {
      this.commitDate(isoDate, onChange);
    }
    this.model.setDraftParts(null);
  }

  #getCurrentYear(): number {
    const { todayIso, viewYear } = this.model.getState();
    return parseIsoDate(todayIso)?.year ?? viewYear;
  }
}
