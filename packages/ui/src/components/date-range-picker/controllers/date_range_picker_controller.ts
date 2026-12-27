import { TemporalController } from "@voloux/ui/core";

import { ReleaseClickController } from "../../../shared/index.js";
import { parseIsoDate } from "../../calendar/index.js";
import { DateRangePickerModel } from "../models/date_range_picker_model.js";
import { buildDefaultRangePresets } from "../utils/build_default_range_presets.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { CalendarView } from "../../calendar/index.js";
import type { DateRangePickerModelOptions } from "../types/date_range_picker_model_options.js";
import type { DateRangePickerNavControl } from "../types/date_range_picker_nav_control.js";
import type { DateRangePickerState } from "../types/date_range_picker_state.js";
import type { DateRangePreset } from "../types/date_range_preset.js";
import type { DateRangeValue } from "../types/date_range_value.js";

export class DateRangePickerController extends TemporalController<DateRangePickerModel> {
  readonly #releaseClick = new ReleaseClickController();
  #dragAnchor: string | null = null;
  #dragCurrent: string | null = null;

  constructor(modelOrOptions: DateRangePickerModel | DateRangePickerModelOptions = {}) {
    super(
      modelOrOptions instanceof DateRangePickerModel
        ? modelOrOptions
        : new DateRangePickerModel(modelOrOptions),
    );
  }

  override getState(): Readonly<DateRangePickerState> {
    return this.model.getState();
  }

  syncOptions(options: DateRangePickerModelOptions): void {
    this.model.syncOptions(options);
  }

  commitRange(nextRange: DateRangeValue, onChange?: (range: DateRangeValue) => void): void {
    const { range } = this.getState();
    this.model.setRange(nextRange);
    if (range.start !== nextRange.start || range.end !== nextRange.end) {
      onChange?.(nextRange);
    }
  }

  shiftMonths(
    delta: -1 | 1,
    context: {
      readonly disabled: boolean;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (context.disabled) {
      return;
    }
    context.onHaptic?.("impactLight");
    this.model.shiftLeftMonth(delta);
  }

  selectRangeDate(
    isoDate: string,
    context: {
      readonly nonInteractive: boolean;
      readonly onChange?: ((range: DateRangeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (context.nonInteractive) {
      return;
    }
    if (this.#releaseClick.consumeClick()) {
      return;
    }
    context.onHaptic?.("selection");
    const { range } = this.model.getState();
    if (range.start === null || range.end !== null) {
      this.commitRange({ start: isoDate, end: null }, context.onChange);
      return;
    }
    if (isoDate < range.start) {
      this.commitRange({ start: isoDate, end: range.start }, context.onChange);
      this.model.setHoverDate(null);
      return;
    }
    this.commitRange({ start: range.start, end: isoDate }, context.onChange);
    this.model.setHoverDate(null);
  }

  handleDayPointerDown(isoDate: string, nonInteractive: boolean): void {
    if (nonInteractive) {
      return;
    }
    this.#releaseClick.end();
    this.#dragAnchor = isoDate;
    this.#dragCurrent = isoDate;
    this.model.setDragPreview(null);
  }

  handleDayPointerEnter(
    isoDate: string,
    context: {
      readonly nonInteractive: boolean;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const anchor = this.#dragAnchor;
    if (context.nonInteractive || anchor === null || isoDate === this.#dragCurrent) {
      return;
    }
    this.#dragCurrent = isoDate;
    const start = isoDate < anchor ? isoDate : anchor;
    const end = isoDate < anchor ? anchor : isoDate;
    this.model.setDragPreview({ start, end });
    context.onHaptic?.("selection");
  }

  handleDayPointerUp(
    isoDate: string,
    context: {
      readonly nonInteractive: boolean;
      readonly onChange?: ((range: DateRangeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const anchor = this.#dragAnchor;
    this.#dragAnchor = null;
    this.#dragCurrent = null;
    this.model.setDragPreview(null);
    if (context.nonInteractive || anchor === null || isoDate === anchor) {
      return;
    }
    // Only a mouse reaches other days, because a finger stays with the day that it presses.
    this.#releaseClick.expect({});
    const start = isoDate < anchor ? isoDate : anchor;
    const end = isoDate < anchor ? anchor : isoDate;
    context.onHaptic?.("snap");
    this.commitRange({ start, end }, context.onChange);
    this.model.setHoverDate(null);
  }

  cancelDrag(): void {
    if (this.#dragAnchor !== null || this.model.getState().dragPreview !== null) {
      this.#dragAnchor = null;
      this.#dragCurrent = null;
      this.model.setDragPreview(null);
    }
  }

  /** The range that a preset selects, or `null` when it lies outside of `minDate` and `maxDate`. */
  resolvePresetRange(
    preset: DateRangePreset,
  ): { readonly start: string; readonly end: string } | null {
    return this.model.resolveAllowedRange(preset);
  }

  /** The ranges on offer. Without any of the app, they count back from today. */
  resolvePresets(given: readonly DateRangePreset[] | undefined): readonly DateRangePreset[] {
    return given ?? buildDefaultRangePresets(this.model.readToday());
  }

  selectPreset(
    preset: DateRangePreset,
    context: {
      readonly nonInteractive: boolean;
      readonly onChange?: ((range: DateRangeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (context.nonInteractive) {
      return;
    }
    const allowed = this.model.resolveAllowedRange(preset);
    if (allowed === null) {
      context.onHaptic?.("boundary");
      return;
    }
    context.onHaptic?.("selection");
    this.commitRange(allowed, context.onChange);
    this.model.setHoverDate(null);
    const parsedStart = parseIsoDate(allowed.start);
    if (parsedStart !== null) {
      this.model.setViewMonth(parsedStart.year, parsedStart.month);
    }
  }

  handleHoverDate(isoDate: string | null, nonInteractive: boolean): void {
    const { range } = this.model.getState();
    if (!nonInteractive && range.start !== null && range.end === null) {
      this.model.setHoverDate(isoDate);
      return;
    }
    this.model.setHoverDate(null);
  }

  jumpToday(context: {
    readonly nonInteractive: boolean;
    readonly onChange?: ((range: DateRangeValue) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (context.nonInteractive) {
      return;
    }
    const todayIso = this.model.readToday();
    const parsed = parseIsoDate(todayIso);
    if (parsed !== null) {
      this.model.setViewMonth(parsed.year, parsed.month);
    }
    this.model.setLeftView("month");
    this.model.setRightView("month");
    this.model.setHoverDate(null);
    if (this.model.resolveAllowedRange({ start: todayIso, end: todayIso }) === null) {
      context.onHaptic?.("boundary");
      return;
    }
    context.onHaptic?.("selection");
    this.commitRange({ start: todayIso, end: todayIso }, context.onChange);
  }

  clearRange(context: {
    readonly nonInteractive: boolean;
    readonly onChange?: ((range: DateRangeValue) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (context.nonInteractive) {
      return;
    }
    this.model.setHoverDate(null);
    context.onHaptic?.("impactLight");
    this.commitRange({ start: null, end: null }, context.onChange);
  }

  setLeftMonth(year: number, month: number): void {
    this.model.setViewMonth(year, month);
  }

  setRightMonth(year: number, month: number): void {
    const shifted = new Date(Date.UTC(year, month - 1, 1));
    this.model.setViewMonth(shifted.getUTCFullYear(), shifted.getUTCMonth());
  }

  cycleLeftView(onHaptic?: (event: HapticEvent) => void): void {
    onHaptic?.("impactLight");
    this.model.setLeftView(
      DateRangePickerModel.nextCalendarView(this.model.getState().leftView),
      true,
    );
  }

  cycleRightView(onHaptic?: (event: HapticEvent) => void): void {
    onHaptic?.("impactLight");
    this.model.setRightView(
      DateRangePickerModel.nextCalendarView(this.model.getState().rightView),
      true,
    );
  }

  setLeftView(view: CalendarView): void {
    this.model.setLeftView(view);
  }

  setRightView(view: CalendarView): void {
    this.model.setRightView(view);
  }

  setNavHovered(control: DateRangePickerNavControl | null): void {
    this.model.setNavHovered(control);
  }

  clearNavHovered(control: DateRangePickerNavControl): void {
    this.model.clearNavHovered(control);
  }

  setNavFocused(control: DateRangePickerNavControl | null): void {
    this.model.setNavFocused(control);
  }

  clearNavFocused(control: DateRangePickerNavControl): void {
    this.model.clearNavFocused(control);
  }

  protected override onUnmount(): void {
    this.#dragAnchor = null;
    this.#dragCurrent = null;
    this.#releaseClick.end();
  }
}
