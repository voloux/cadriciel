import { LocaleNumberParser, TemporalController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { DurationPickerModel } from "../models/duration_picker_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { DurationKeyEvent } from "../types/duration_key_event.js";
import type { DurationPickerModelOptions } from "../types/duration_picker_model_options.js";
import type { DurationPickerState } from "../types/duration_picker_state.js";
import type { DurationSegment } from "../types/duration_segment.js";

export class DurationPickerController extends TemporalController<DurationPickerModel> {
  #digitBuffer: { segment: DurationSegment | null; digits: string; timestamp: number } = {
    segment: null,
    digits: "",
    timestamp: 0,
  };

  constructor(modelOrOptions: DurationPickerModel | DurationPickerModelOptions = {}) {
    super(
      modelOrOptions instanceof DurationPickerModel
        ? modelOrOptions
        : new DurationPickerModel(modelOrOptions),
    );
  }

  override getState(): Readonly<DurationPickerState> {
    return this.model.getState();
  }

  syncOptions(options: DurationPickerModelOptions): void {
    this.model.syncOptions(options);
  }

  commitSeconds(
    rawNext: number,
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((totalSeconds: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): number | null {
    if (context.disabled) {
      return null;
    }
    const { totalSeconds } = this.getState();
    const clamped = this.model.setTotalSeconds(rawNext);
    if (clamped !== totalSeconds) {
      context.onHaptic?.("selection");
      context.onChange?.(clamped);
    }
    return clamped;
  }

  stepBy(
    deltaSeconds: number,
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((totalSeconds: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const currentTotal = this.model.getState().totalSeconds;
    this.model.setRollDirection(deltaSeconds >= 0 ? "up" : "down");
    this.commitSeconds(currentTotal + deltaSeconds, context);
  }

  scrubTotal(
    nextTotal: number,
    context: {
      readonly disabled: boolean;
      readonly onChange?: ((totalSeconds: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const currentTotal = this.model.getState().totalSeconds;
    this.model.setRollDirection(nextTotal >= currentTotal ? "up" : "down");
    this.commitSeconds(nextTotal, context);
  }

  handleSegmentKeyDown(
    segment: DurationSegment,
    unitSeconds: number,
    event: DurationKeyEvent,
    context: {
      readonly disabled: boolean;
      readonly isRtl: boolean;
      readonly orderedSegments: readonly DurationSegment[];
      readonly segmentNodes: Readonly<Partial<Record<DurationSegment, unknown>>>;
      readonly onChange?: ((totalSeconds: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (context.disabled || isBrowserShortcut(event)) {
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const currentIdx = context.orderedSegments.indexOf(segment);
      if (currentIdx !== -1) {
        const rightDelta = context.isRtl ? -1 : 1;
        const delta = event.key === "ArrowRight" ? rightDelta : -rightDelta;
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

    const state = this.model.getState();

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
        this.commitSeconds(parsed * 3600 + state.minutes * 60 + state.seconds, context);
      } else if (segment === "minutes") {
        this.commitSeconds(state.hours * 3600 + Math.min(59, parsed) * 60 + state.seconds, context);
      } else {
        this.commitSeconds(state.hours * 3600 + state.minutes * 60 + Math.min(59, parsed), context);
      }
      return;
    }

    const minSeconds = this.model.getMinSeconds();
    const maxSeconds = this.model.getMaxSeconds();
    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.stepBy(unitSeconds, context);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      this.stepBy(-unitSeconds, context);
    } else if (event.key === "Home") {
      event.preventDefault();
      this.commitSeconds(minSeconds, context);
    } else if (event.key === "End" && maxSeconds !== undefined) {
      event.preventDefault();
      this.commitSeconds(maxSeconds, context);
    }
  }

  focusSegment(segment: DurationSegment, focusVisible: boolean): void {
    this.model.setFocusedSegment(segment, focusVisible);
  }

  blurSegment(segment: DurationSegment): void {
    this.model.clearFocusedSegment(segment);
  }

  protected override onUnmount(): void {
    this.#digitBuffer = { segment: null, digits: "", timestamp: 0 };
  }
}
