import { DurationFormatter, TemporalModel } from "@voloux/ui/core";

import { decomposeDuration } from "../utils/decompose_duration.js";

import type { DurationPickerModelOptions } from "../types/duration_picker_model_options.js";
import type { DurationPickerState } from "../types/duration_picker_state.js";
import type { DurationSegment } from "../types/duration_segment.js";

export class DurationPickerModel extends TemporalModel {
  #durationState: DurationPickerState;
  #isControlled: boolean;
  #controlledSeconds: number | undefined;
  #uncontrolledSeconds: number;
  #minSeconds: number;
  #maxSeconds: number | undefined;

  constructor(options: DurationPickerModelOptions = {}) {
    const isControlled = options.totalSeconds !== undefined;
    const uncontrolledSeconds = Math.max(0, options.defaultTotalSeconds ?? 0);
    const totalSeconds = isControlled
      ? Math.max(0, options.totalSeconds ?? 0)
      : uncontrolledSeconds;
    const parts = decomposeDuration(totalSeconds);

    const initialState: DurationPickerState = {
      viewYear: 1970,
      viewMonth: 0,
      selectedIso: null,
      focusedIso: null,
      open: false,
      totalSeconds,
      hours: parts.hours,
      minutes: parts.minutes,
      seconds: parts.seconds,
      accessibleSummary: DurationFormatter.formatAccessibleDuration(totalSeconds),
      focusedSegment: null,
      focusVisible: false,
      rollDirection: null,
    };

    super({ viewYear: 1970, viewMonth: 0, selectedIso: null, focusedIso: null, open: false });

    this.#durationState = initialState;
    this.#isControlled = isControlled;
    this.#controlledSeconds = options.totalSeconds;
    this.#uncontrolledSeconds = uncontrolledSeconds;
    this.#minSeconds = Math.max(0, options.minSeconds ?? 0);
    this.#maxSeconds = options.maxSeconds;

    this.syncStateSilent(() => initialState);
  }

  override getState(): Readonly<DurationPickerState> {
    return this.#durationState;
  }

  getMinSeconds(): number {
    return this.#minSeconds;
  }

  getMaxSeconds(): number | undefined {
    return this.#maxSeconds;
  }

  clampSeconds(rawNext: number): number {
    let clamped = Math.max(this.#minSeconds, Math.round(rawNext));
    if (this.#maxSeconds !== undefined) {
      clamped = Math.min(this.#maxSeconds, clamped);
    }
    return clamped;
  }

  syncOptions(options: DurationPickerModelOptions): void {
    const prev = this.#durationState;
    this.#isControlled = options.totalSeconds !== undefined;
    this.#controlledSeconds = options.totalSeconds;
    this.#minSeconds = Math.max(0, options.minSeconds ?? 0);
    this.#maxSeconds = options.maxSeconds;

    const totalSeconds = this.#isControlled
      ? Math.max(0, this.#controlledSeconds ?? 0)
      : this.#uncontrolledSeconds;

    if (prev.totalSeconds === totalSeconds) {
      return;
    }

    const parts = decomposeDuration(totalSeconds);
    const next: DurationPickerState = {
      ...prev,
      totalSeconds,
      hours: parts.hours,
      minutes: parts.minutes,
      seconds: parts.seconds,
      accessibleSummary: DurationFormatter.formatAccessibleDuration(totalSeconds),
    };
    this.#durationState = next;
    this.syncStateSilent(() => next);
  }

  setTotalSeconds(rawNext: number): number {
    const clamped = this.clampSeconds(rawNext);
    if (!this.#isControlled) {
      this.#uncontrolledSeconds = clamped;
    }
    const totalSeconds = this.#isControlled
      ? Math.max(0, this.#controlledSeconds ?? 0)
      : this.#uncontrolledSeconds;
    const parts = decomposeDuration(totalSeconds);
    this.#commitPatch({
      totalSeconds,
      hours: parts.hours,
      minutes: parts.minutes,
      seconds: parts.seconds,
      accessibleSummary: DurationFormatter.formatAccessibleDuration(totalSeconds),
    });
    return clamped;
  }

  setRollDirection(direction: "up" | "down" | null): void {
    if (this.#durationState.rollDirection === direction) {
      return;
    }
    this.#commitPatch({ rollDirection: direction });
  }

  setFocusedSegment(segment: DurationSegment | null, focusVisible: boolean): void {
    const prev = this.#durationState;
    if (prev.focusedSegment === segment && prev.focusVisible === focusVisible) {
      return;
    }
    this.#commitPatch({ focusedSegment: segment, focusVisible });
  }

  clearFocusedSegment(segment: DurationSegment): void {
    const prev = this.#durationState;
    const nextSegment = prev.focusedSegment === segment ? null : prev.focusedSegment;
    if (nextSegment === prev.focusedSegment && !prev.focusVisible) {
      return;
    }
    this.#commitPatch({ focusedSegment: nextSegment, focusVisible: false });
  }

  #commitPatch(patch: Partial<DurationPickerState>): void {
    const next: DurationPickerState = { ...this.#durationState, ...patch };
    this.#durationState = next;
    this.setState(next);
  }
}
