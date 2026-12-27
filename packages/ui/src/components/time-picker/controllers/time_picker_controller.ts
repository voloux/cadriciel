import { LocaleNumberParser, TemporalController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { TimePickerModel } from "../models/time_picker_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { TimeKeyEvent } from "../types/time_key_event.js";
import type { TimePickerModelOptions } from "../types/time_picker_model_options.js";
import type { TimePickerState } from "../types/time_picker_state.js";
import type { TimeSegment } from "../types/time_segment.js";
import type { TimeValue } from "../types/time_value.js";

export class TimePickerController extends TemporalController<TimePickerModel> {
  #digitBuffer: { segment: TimeSegment | null; digits: string; timestamp: number } = {
    segment: null,
    digits: "",
    timestamp: 0,
  };

  constructor(modelOrOptions: TimePickerModel | TimePickerModelOptions = {}) {
    super(
      modelOrOptions instanceof TimePickerModel
        ? modelOrOptions
        : new TimePickerModel(modelOrOptions),
    );
  }

  override getState(): Readonly<TimePickerState> {
    return this.model.getState();
  }

  syncOptions(options: TimePickerModelOptions): void {
    this.model.syncOptions(options);
  }

  commitTime(
    next: TimeValue,
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((value: TimeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): TimeValue | null {
    if (context.disabled) {
      return null;
    }
    const { hours, minutes, seconds } = this.getState();
    const normalized = this.model.setTime(next);
    if (
      normalized.hours !== hours ||
      normalized.minutes !== minutes ||
      normalized.seconds !== seconds
    ) {
      context.onHaptic?.("selection");
      context.onChange?.(normalized);
    }
    return normalized;
  }

  stepHours(
    delta: number,
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((value: TimeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    this.model.setRollDirection("hours", delta >= 0 ? "up" : "down");
    this.commitTime(
      { hours: state.hours + delta, minutes: state.minutes, seconds: state.seconds },
      context,
    );
  }

  stepMinutes(
    delta: number,
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((value: TimeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    this.model.setRollDirection("minutes", delta >= 0 ? "up" : "down");
    this.commitTime(
      { hours: state.hours, minutes: state.minutes + delta, seconds: state.seconds },
      context,
    );
  }

  stepSeconds(
    delta: number,
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((value: TimeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    this.model.setRollDirection("seconds", delta >= 0 ? "up" : "down");
    this.commitTime(
      { hours: state.hours, minutes: state.minutes, seconds: state.seconds + delta },
      context,
    );
  }

  scrubSegment(
    segment: TimeSegment,
    nextValue: number,
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((value: TimeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    if (segment === "hours") {
      this.model.setRollDirection("hours", nextValue >= state.hours ? "up" : "down");
      this.commitTime(
        { hours: nextValue, minutes: state.minutes, seconds: state.seconds },
        context,
      );
      return;
    }
    if (segment === "minutes") {
      this.model.setRollDirection("minutes", nextValue >= state.minutes ? "up" : "down");
      this.commitTime({ hours: state.hours, minutes: nextValue, seconds: state.seconds }, context);
      return;
    }
    this.model.setRollDirection("seconds", nextValue >= state.seconds ? "up" : "down");
    this.commitTime({ hours: state.hours, minutes: state.minutes, seconds: nextValue }, context);
  }

  setPeriod(
    period: "AM" | "PM",
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((value: TimeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    const targetPm = period === "PM";
    if (targetPm === state.hours >= 12) {
      return;
    }
    const nextHours = targetPm ? state.hours + 12 : state.hours - 12;
    this.commitTime({ hours: nextHours, minutes: state.minutes, seconds: state.seconds }, context);
  }

  handleSegmentKeyDown(
    segment: TimeSegment,
    event: TimeKeyEvent,
    context: {
      readonly disabled: boolean;
      readonly orderedSegments: readonly TimeSegment[];
      readonly segmentNodes: Readonly<Partial<Record<TimeSegment, unknown>>>;
      readonly onChange?: ((value: TimeValue) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (context.disabled || isBrowserShortcut(event)) {
      return;
    }
    const state = this.model.getState();
    const minuteStep = this.model.getMinuteStep();
    const secondStep = this.model.getSecondStep();

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const currentIdx = context.orderedSegments.indexOf(segment);
      if (currentIdx !== -1) {
        const delta = event.key === "ArrowRight" ? 1 : -1;
        const nextIdx =
          (currentIdx + delta + context.orderedSegments.length) % context.orderedSegments.length;
        const nextSegment = context.orderedSegments[nextIdx];
        if (nextSegment !== undefined) {
          event.preventDefault();
          DomInteractionController.focusDomElement(context.segmentNodes[nextSegment]);
        }
      }
      return;
    }

    const digit = LocaleNumberParser.normalizeUnicodeDigits(event.key);
    if (/^[0-9]$/.test(digit)) {
      event.preventDefault();
      const now = Date.now();
      const prev = this.#digitBuffer;
      const nextDigits =
        prev.segment === segment && now - prev.timestamp < 800 && prev.digits.length < 2
          ? `${prev.digits}${digit}`
          : digit;
      this.#digitBuffer = { segment, digits: nextDigits, timestamp: now };
      const parsed = Number.parseInt(nextDigits, 10);
      if (segment === "hours") {
        const maxH = state.hourFormat === "12" ? 12 : 23;
        const clamped = Math.min(maxH, parsed);
        if (state.hourFormat === "12") {
          const base = clamped === 12 ? 0 : clamped;
          this.commitTime(
            {
              hours: state.hours >= 12 ? base + 12 : base,
              minutes: state.minutes,
              seconds: state.seconds,
            },
            context,
          );
        } else {
          this.commitTime(
            { hours: clamped, minutes: state.minutes, seconds: state.seconds },
            context,
          );
        }
      } else if (segment === "minutes") {
        this.commitTime(
          { hours: state.hours, minutes: Math.min(59, parsed), seconds: state.seconds },
          context,
        );
      } else {
        this.commitTime(
          { hours: state.hours, minutes: state.minutes, seconds: Math.min(59, parsed) },
          context,
        );
      }
      return;
    }

    if (segment === "hours") {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        this.stepHours(1, context);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        this.stepHours(-1, context);
      } else if (event.key === "Home") {
        event.preventDefault();
        this.commitTime({ hours: 0, minutes: state.minutes, seconds: state.seconds }, context);
      } else if (event.key === "End") {
        event.preventDefault();
        this.commitTime({ hours: 23, minutes: state.minutes, seconds: state.seconds }, context);
      }
      return;
    }

    if (segment === "minutes") {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        this.stepMinutes(minuteStep, context);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        this.stepMinutes(-minuteStep, context);
      } else if (event.key === "Home") {
        event.preventDefault();
        this.commitTime({ hours: state.hours, minutes: 0, seconds: state.seconds }, context);
      } else if (event.key === "End") {
        event.preventDefault();
        this.commitTime(
          { hours: state.hours, minutes: 60 - minuteStep, seconds: state.seconds },
          context,
        );
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.stepSeconds(secondStep, context);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      this.stepSeconds(-secondStep, context);
    } else if (event.key === "Home") {
      event.preventDefault();
      this.commitTime({ hours: state.hours, minutes: state.minutes, seconds: 0 }, context);
    } else if (event.key === "End") {
      event.preventDefault();
      this.commitTime(
        { hours: state.hours, minutes: state.minutes, seconds: 60 - secondStep },
        context,
      );
    }
  }

  focusSegment(segment: TimeSegment, focusVisible: boolean): void {
    this.model.setFocusedSegment(segment, focusVisible);
  }

  blurSegment(segment: TimeSegment): void {
    this.model.clearFocusedSegment(segment);
  }

  protected override onUnmount(): void {
    this.#digitBuffer = { segment: null, digits: "", timestamp: 0 };
  }
}
