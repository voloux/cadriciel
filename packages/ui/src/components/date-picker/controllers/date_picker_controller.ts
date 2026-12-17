import { TemporalController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { formatIsoDate, parseIsoDate } from "../../calendar/index.js";
import { defaultAnchorRect } from "../constants/default_anchor_rect.js";
import { DatePickerModel } from "../models/date_picker_model.js";

import type { BoundingRect } from "@voloux/ui/core";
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

  static readAnchorRect(node: unknown): BoundingRect {
    if (DatePickerController.#hasBoundingRect(node)) {
      const rect = node.getBoundingClientRect();
      return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    }
    return defaultAnchorRect;
  }

  static #hasBoundingRect(
    node: unknown,
  ): node is {
    readonly getBoundingClientRect: () => {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    };
  } {
    return (
      typeof node === "object" &&
      node !== null &&
      "getBoundingClientRect" in node &&
      typeof node.getBoundingClientRect === "function"
    );
  }

  override getState(): Readonly<DatePickerState> {
    return this.model.getState();
  }

  syncOptions(options: DatePickerModelOptions): void {
    this.model.syncOptions(options);
  }

  commitDate(nextValue: string | null, onChange?: (isoDate: string | null) => void): boolean {
    if (nextValue !== null && this.model.isDateDisabled(nextValue)) {
      return false;
    }
    this.model.setSelectedIso(nextValue);
    onChange?.(nextValue);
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
      readonly triggerNode: unknown;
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
    DomInteractionController.focusDomElement(context.triggerNode);
  }

  handleToday(context: {
    readonly disabled: boolean;
    readonly readOnly: boolean;
    readonly triggerNode: unknown;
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
    DomInteractionController.focusDomElement(context.triggerNode);
  }

  handleClear(context: {
    readonly disabled: boolean;
    readonly readOnly: boolean;
    readonly triggerNode: unknown;
    readonly onChange?: ((isoDate: string | null) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (context.disabled || context.readOnly) {
      return;
    }
    context.onHaptic?.("impactLight");
    this.commitDate(null, context.onChange);
    this.model.setOpen(false);
    DomInteractionController.focusDomElement(context.triggerNode);
  }

  openOverlay(containerNode: unknown): void {
    this.model.openWithAnchor(DatePickerController.readAnchorRect(containerNode));
  }

  closeOverlay(): void {
    this.model.closeAndClearDraft();
  }

  handleToggle(context: {
    readonly disabled: boolean;
    readonly readOnly: boolean;
    readonly containerNode: unknown;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (context.disabled || context.readOnly) {
      return;
    }
    context.onHaptic?.("impactLight");
    if (this.model.getState().open) {
      this.closeOverlay();
    } else {
      this.openOverlay(context.containerNode);
    }
  }

  handleKeyDown(
    event: DatePickerKeyEvent,
    context: {
      readonly disabled: boolean;
      readonly readOnly: boolean;
      readonly containerNode: unknown;
    },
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
      this.openOverlay(context.containerNode);
    }
  }

  handleTriggerKeyDown(
    event: DatePickerKeyEvent,
    context: {
      readonly disabled: boolean;
      readonly readOnly: boolean;
      readonly containerNode: unknown;
    },
  ): void {
    if (event.key !== "Enter") {
      this.handleKeyDown(event, context);
    }
  }

  handlePopoverKeyDown(event: DatePickerKeyEvent, triggerNode: unknown): void {
    if (event.key === "Escape") {
      event.preventDefault();
      this.closeOverlay();
      DomInteractionController.focusDomElement(triggerNode);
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
