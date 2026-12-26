import { TemporalController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { formatIsoDate, parseIsoDate } from "../../calendar/index.js";
import { DatePickerModel } from "../models/date_picker_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { DatePickerKeyEvent } from "../types/date_picker_key_event.js";
import type { DatePickerModelOptions } from "../types/date_picker_model_options.js";
import type { DatePickerState } from "../types/date_picker_state.js";

export class DatePickerController extends TemporalController<DatePickerModel> {
  constructor(modelOrOptions: DatePickerModel | DatePickerModelOptions = {}) {
    super(
      modelOrOptions instanceof DatePickerModel
        ? modelOrOptions
        : new DatePickerModel(modelOrOptions),
    );
  }

  override getState(): Readonly<DatePickerState> {
    return this.model.getState();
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
    const { todayIso } = this.model.getState();
    context.onHaptic?.("selection");
    this.commitDate(todayIso, context.onChange);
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
    if (context.disabled || context.readOnly) {
      return;
    }
    const { open } = this.model.getState();
    if (event.key === "Escape" && open) {
      event.preventDefault();
      this.closeOverlay();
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

  blurInput(): void {
    this.model.setInputFocused(false);
    this.model.setDraftText(null);
  }

  setInputFocused(focused: boolean): void {
    this.model.setInputFocused(focused);
  }

  setTriggerHovered(hovered: boolean): void {
    this.model.setTriggerHovered(hovered);
  }

  setTriggerFocused(focused: boolean): void {
    this.model.setTriggerFocused(focused);
  }
}
