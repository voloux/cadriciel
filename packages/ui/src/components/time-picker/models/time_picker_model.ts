import { TemporalModel } from "@voloux/ui/core";

import type { TimeHourFormat } from "../types/time_hour_format.js";
import type { TimePickerModelOptions } from "../types/time_picker_model_options.js";
import type { TimePickerState } from "../types/time_picker_state.js";
import type { TimeSegment } from "../types/time_segment.js";
import type { TimeValue } from "../types/time_value.js";

export class TimePickerModel extends TemporalModel {
  #timeState: TimePickerState;
  #controlledHours: number | undefined;
  #controlledMinutes: number | undefined;
  #controlledSeconds: number | undefined;
  #internalTime: TimeValue;
  #minuteStep: number;
  #secondStep: number;

  constructor(options: TimePickerModelOptions = {}) {
    const hourFormat: TimeHourFormat = options.hourFormat ?? "24";
    const hours = TimePickerModel.wrapValue(options.hours ?? 0, 24);
    const minutes = TimePickerModel.wrapValue(options.minutes ?? 0, 60);
    const seconds = TimePickerModel.wrapValue(options.seconds ?? 0, 60);
    const initialState: TimePickerState = {
      viewYear: 1970,
      viewMonth: 0,
      selectedIso: null,
      focusedIso: null,
      open: false,
      hours,
      minutes,
      seconds,
      hourFormat,
      displayHour: TimePickerModel.#resolveDisplayHour(hours, hourFormat),
      isPm: hours >= 12,
      focusedSegment: null,
      focusVisible: false,
      rollDirection: { hours: null, minutes: null, seconds: null },
    };

    super({ viewYear: 1970, viewMonth: 0, selectedIso: null, focusedIso: null, open: false });

    this.#timeState = initialState;
    this.#controlledHours = options.hours;
    this.#controlledMinutes = options.minutes;
    this.#controlledSeconds = options.seconds;
    this.#internalTime = { hours, minutes, seconds };
    this.#minuteStep = Math.max(1, Math.min(30, options.minuteStep ?? 1));
    this.#secondStep = Math.max(1, Math.min(30, options.secondStep ?? 1));

    this.syncStateSilent(() => initialState);
  }

  static wrapValue(value: number, modulus: number): number {
    return ((value % modulus) + modulus) % modulus;
  }

  static #resolveDisplayHour(hours: number, hourFormat: TimeHourFormat): number {
    if (hourFormat === "12") {
      const mod12 = hours % 12;
      return mod12 === 0 ? 12 : mod12;
    }
    return hours;
  }

  override getState(): Readonly<TimePickerState> {
    return this.#timeState;
  }

  getMinuteStep(): number {
    return this.#minuteStep;
  }

  getSecondStep(): number {
    return this.#secondStep;
  }

  syncOptions(options: TimePickerModelOptions): void {
    const prev = this.#timeState;
    this.#controlledHours = options.hours;
    this.#controlledMinutes = options.minutes;
    this.#controlledSeconds = options.seconds;
    this.#minuteStep = Math.max(1, Math.min(30, options.minuteStep ?? 1));
    this.#secondStep = Math.max(1, Math.min(30, options.secondStep ?? 1));

    const hourFormat: TimeHourFormat = options.hourFormat ?? "24";
    const hours =
      this.#controlledHours !== undefined
        ? TimePickerModel.wrapValue(this.#controlledHours, 24)
        : this.#internalTime.hours;
    const minutes =
      this.#controlledMinutes !== undefined
        ? TimePickerModel.wrapValue(this.#controlledMinutes, 60)
        : this.#internalTime.minutes;
    const seconds =
      this.#controlledSeconds !== undefined
        ? TimePickerModel.wrapValue(this.#controlledSeconds, 60)
        : this.#internalTime.seconds;

    if (
      prev.hours === hours &&
      prev.minutes === minutes &&
      prev.seconds === seconds &&
      prev.hourFormat === hourFormat
    ) {
      return;
    }

    const next: TimePickerState = {
      ...prev,
      hours,
      minutes,
      seconds,
      hourFormat,
      displayHour: TimePickerModel.#resolveDisplayHour(hours, hourFormat),
      isPm: hours >= 12,
    };
    this.#timeState = next;
    this.syncStateSilent(() => next);
  }

  setTime(nextTime: TimeValue): TimeValue {
    const normalized: TimeValue = {
      hours: TimePickerModel.wrapValue(nextTime.hours, 24),
      minutes: TimePickerModel.wrapValue(nextTime.minutes, 60),
      seconds: TimePickerModel.wrapValue(nextTime.seconds, 60),
    };
    this.#internalTime = normalized;
    const hours =
      this.#controlledHours !== undefined
        ? TimePickerModel.wrapValue(this.#controlledHours, 24)
        : normalized.hours;
    const minutes =
      this.#controlledMinutes !== undefined
        ? TimePickerModel.wrapValue(this.#controlledMinutes, 60)
        : normalized.minutes;
    const seconds =
      this.#controlledSeconds !== undefined
        ? TimePickerModel.wrapValue(this.#controlledSeconds, 60)
        : normalized.seconds;
    this.#commitPatch({ hours, minutes, seconds });
    return normalized;
  }

  setRollDirection(segment: TimeSegment, direction: "up" | "down" | null): void {
    const prev = this.#timeState.rollDirection;
    if (prev[segment] === direction) {
      return;
    }
    this.#commitPatch({ rollDirection: { ...prev, [segment]: direction } });
  }

  setFocusedSegment(segment: TimeSegment | null, focusVisible: boolean): void {
    const prev = this.#timeState;
    if (prev.focusedSegment === segment && prev.focusVisible === focusVisible) {
      return;
    }
    this.#commitPatch({ focusedSegment: segment, focusVisible });
  }

  clearFocusedSegment(segment: TimeSegment): void {
    const prev = this.#timeState;
    const nextSegment = prev.focusedSegment === segment ? null : prev.focusedSegment;
    if (nextSegment === prev.focusedSegment && !prev.focusVisible) {
      return;
    }
    this.#commitPatch({ focusedSegment: nextSegment, focusVisible: false });
  }

  #commitPatch(patch: Partial<TimePickerState>): void {
    const prev = this.#timeState;
    const hours = patch.hours ?? prev.hours;
    const hourFormat = patch.hourFormat ?? prev.hourFormat;
    const next: TimePickerState = {
      ...prev,
      ...patch,
      hours,
      hourFormat,
      displayHour: TimePickerModel.#resolveDisplayHour(hours, hourFormat),
      isPm: hours >= 12,
    };
    this.#timeState = next;
    this.setState(next);
  }
}
