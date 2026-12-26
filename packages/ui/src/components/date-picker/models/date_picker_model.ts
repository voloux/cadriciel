import { TemporalModel } from "@voloux/ui/core";

import { parseIsoDate, resolveTodayIso } from "../../calendar/index.js";
import { readDateParts } from "../utils/read_date_parts.js";

import type { DateParts } from "../types/date_parts.js";
import type { DatePickerModelOptions } from "../types/date_picker_model_options.js";
import type { DatePickerState } from "../types/date_picker_state.js";

export class DatePickerModel extends TemporalModel {
  #pickerState: DatePickerState;
  #isControlled: boolean;
  #controlledValue: string | null | undefined;
  #uncontrolledValue: string | null;
  #minDate: string | undefined;
  #maxDate: string | undefined;
  #disabledDates: ReadonlySet<string>;
  #todayDateOverride: string | undefined;
  #timeZone: string | undefined;

  constructor(options: DatePickerModelOptions = {}) {
    const isControlled = options.value !== undefined;
    const uncontrolledValue = options.defaultValue ?? null;
    const committedValue = isControlled ? (options.value ?? null) : uncontrolledValue;
    const initialParsed = parseIsoDate(committedValue);
    const todayIso = resolveTodayIso(options.todayDate, options.timeZone);
    const parsedToday = parseIsoDate(todayIso);
    const viewYear = initialParsed?.year ?? parsedToday?.year ?? new Date().getFullYear();
    const viewMonth = initialParsed?.month ?? parsedToday?.month ?? new Date().getMonth();

    const initialState: DatePickerState = {
      viewYear,
      viewMonth,
      selectedIso: committedValue,
      focusedIso: committedValue,
      open: false,
      draftText: null,
      draftParts: null,
      calendarYear: initialParsed?.year,
      calendarMonth: initialParsed?.month,
      inputFocused: false,
      triggerHovered: false,
      triggerFocused: false,
      todayIso,
    };

    super({
      viewYear,
      viewMonth,
      selectedIso: committedValue,
      focusedIso: committedValue,
      open: false,
    });

    this.#pickerState = initialState;
    this.#isControlled = isControlled;
    this.#controlledValue = options.value;
    this.#uncontrolledValue = uncontrolledValue;
    this.#minDate = options.minDate;
    this.#maxDate = options.maxDate;
    this.#disabledDates = new Set<string>(options.disabledDates ?? []);
    this.#todayDateOverride = options.todayDate;
    this.#timeZone = options.timeZone;

    this.syncStateSilent(() => initialState);
  }

  override getState(): Readonly<DatePickerState> {
    return this.#pickerState;
  }

  /** The parts of the date as they are shown. */
  getParts(): DateParts {
    return this.#pickerState.draftParts ?? readDateParts(this.#pickerState.selectedIso);
  }

  isDateDisabled(isoDate: string): boolean {
    if (this.#minDate !== undefined && isoDate < this.#minDate) {
      return true;
    }
    if (this.#maxDate !== undefined && isoDate > this.#maxDate) {
      return true;
    }
    if (this.#disabledDates.has(isoDate)) {
      return true;
    }
    return false;
  }

  syncOptions(options: DatePickerModelOptions): void {
    const prev = this.#pickerState;
    const isTodayStable =
      this.#todayDateOverride === options.todayDate && this.#timeZone === options.timeZone;

    this.#isControlled = options.value !== undefined;
    this.#controlledValue = options.value;
    this.#minDate = options.minDate;
    this.#maxDate = options.maxDate;
    this.#disabledDates = new Set<string>(options.disabledDates ?? []);
    this.#todayDateOverride = options.todayDate;
    this.#timeZone = options.timeZone;

    const committedValue = this.#isControlled
      ? (this.#controlledValue ?? null)
      : this.#uncontrolledValue;
    const todayIso = isTodayStable
      ? prev.todayIso
      : resolveTodayIso(options.todayDate, options.timeZone);

    if (prev.selectedIso === committedValue && prev.todayIso === todayIso) {
      return;
    }

    const next: DatePickerState = {
      ...prev,
      selectedIso: committedValue,
      draftParts: prev.selectedIso === committedValue ? prev.draftParts : null,
      todayIso,
    };
    this.#pickerState = next;
    this.syncStateSilent(() => next);
  }

  override setSelectedIso(iso: string | null): void {
    if (!this.#isControlled) {
      this.#uncontrolledValue = iso;
    }
    const committedValue = this.#isControlled
      ? (this.#controlledValue ?? null)
      : this.#uncontrolledValue;
    const parsedNext = parseIsoDate(iso);
    const patch: Partial<DatePickerState> = {
      selectedIso: committedValue,
      focusedIso: committedValue,
      draftText: null,
      draftParts: null,
    };
    if (parsedNext !== null) {
      this.#commitPatch({
        ...patch,
        viewYear: parsedNext.year,
        viewMonth: parsedNext.month,
        calendarYear: parsedNext.year,
        calendarMonth: parsedNext.month,
      });
      return;
    }
    this.#commitPatch(patch);
  }

  override setViewMonth(year: number, month: number): void {
    const normalized = new Date(Date.UTC(year, month, 1));
    const nextYear = normalized.getUTCFullYear();
    const nextMonth = normalized.getUTCMonth();
    this.#commitPatch({
      viewYear: nextYear,
      viewMonth: nextMonth,
      calendarYear: nextYear,
      calendarMonth: nextMonth,
    });
  }

  override setOpen(open: boolean): void {
    if (this.#pickerState.open === open) {
      return;
    }
    this.#commitPatch({ open });
  }

  openAtSelection(): void {
    const parsedCommitted = parseIsoDate(this.#pickerState.selectedIso);
    this.#commitPatch({
      open: true,
      calendarYear: parsedCommitted?.year,
      calendarMonth: parsedCommitted?.month,
      viewYear: parsedCommitted?.year ?? this.#pickerState.viewYear,
      viewMonth: parsedCommitted?.month ?? this.#pickerState.viewMonth,
    });
  }

  closeAndClearDraft(): void {
    const { open, draftText, draftParts } = this.#pickerState;
    if (!open && draftText === null && draftParts === null) {
      return;
    }
    this.#commitPatch({ open: false, draftText: null, draftParts: null });
  }

  setDraftText(draftText: string | null): void {
    if (this.#pickerState.draftText === draftText) {
      return;
    }
    this.#commitPatch({ draftText });
  }

  setDraftParts(draftParts: DateParts | null): void {
    if (this.#pickerState.draftParts === draftParts) {
      return;
    }
    this.#commitPatch({ draftParts });
  }

  setInputFocused(inputFocused: boolean): void {
    if (this.#pickerState.inputFocused === inputFocused) {
      return;
    }
    this.#commitPatch({ inputFocused });
  }

  setTriggerHovered(triggerHovered: boolean): void {
    if (this.#pickerState.triggerHovered === triggerHovered) {
      return;
    }
    this.#commitPatch({ triggerHovered });
  }

  setTriggerFocused(triggerFocused: boolean): void {
    if (this.#pickerState.triggerFocused === triggerFocused) {
      return;
    }
    this.#commitPatch({ triggerFocused });
  }

  #commitPatch(patch: Partial<DatePickerState>): void {
    const next: DatePickerState = { ...this.#pickerState, ...patch };
    this.#pickerState = next;
    this.setState(next);
  }
}
