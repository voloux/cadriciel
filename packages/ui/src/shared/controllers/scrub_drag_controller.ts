import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "./dom_interaction_controller.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { ScrubPointerEvent } from "../types/scrub_pointer_event.js";
import type { ScrubSession } from "../types/scrub_session.js";

export class ScrubDragController {
  static readonly DEFAULT_STEP = 1;
  static readonly DEFAULT_PIXELS_PER_STEP = 8;
  static readonly CAPTURE_SLOP_PX = 3;

  #session: ScrubSession | null = null;
  #stopReleaseWatch: (() => void) | null = null;
  #holdDelayTimer: ReturnType<typeof setTimeout> | null = null;
  #holdInterval: ReturnType<typeof setInterval> | null = null;

  static #clampNumeric(
    value: number,
    min: number | undefined,
    max: number | undefined,
  ): { readonly clamped: number; readonly hitBoundary: boolean } {
    let clamped = value;
    let hitBoundary = false;

    if (min !== undefined && clamped <= min) {
      clamped = min;
      hitBoundary = true;
    }
    if (max !== undefined && clamped >= max) {
      clamped = max;
      hitBoundary = true;
    }

    return { clamped, hitBoundary };
  }

  static #roundDecimalDrift(value: number): number {
    return Number(value.toFixed(10));
  }

  stopHoldRepeat(): void {
    if (this.#holdDelayTimer !== null) {
      clearTimeout(this.#holdDelayTimer);
      this.#holdDelayTimer = null;
    }
    if (this.#holdInterval !== null) {
      clearInterval(this.#holdInterval);
      this.#holdInterval = null;
    }
  }

  stopReleaseWatch(): void {
    this.#stopReleaseWatch?.();
    this.#stopReleaseWatch = null;
  }

  dispose(): void {
    this.stopHoldRepeat();
    this.stopReleaseWatch();
    this.#session = null;
  }

  startHoldRepeat(
    stepFn: () => void,
    config: {
      readonly enabled: boolean;
      readonly holdRepeatDelayMs: number;
      readonly holdRepeatIntervalMs: number;
    },
  ): void {
    this.stopHoldRepeat();
    if (!config.enabled) {
      return;
    }

    stepFn();
    const delayMs = Math.max(0, config.holdRepeatDelayMs);
    const intervalMs = Math.max(1, config.holdRepeatIntervalMs);

    this.#holdDelayTimer = setTimeout(() => {
      this.#holdDelayTimer = null;
      this.#holdInterval = setInterval(() => {
        stepFn();
      }, intervalMs);
    }, delayMs);
  }

  handlePointerDown(
    event: ScrubPointerEvent,
    config: {
      readonly enabled: boolean;
      readonly axis: "horizontal" | "vertical";
      readonly value: number;
      readonly min?: number | undefined;
      readonly max?: number | undefined;
      readonly onScrubbingChange: (scrubbing: boolean) => void;
    },
  ): void {
    if (!config.enabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }

    const startCoord = config.axis === "vertical" ? event.clientY : event.clientX;
    const initialBoundary =
      (config.min !== undefined && config.value <= config.min) ||
      (config.max !== undefined && config.value >= config.max);

    // The pointer is NOT captured here: capturing on pointerdown retargets pointerup/click to
    // this element, so taps on descendant buttons would never reach them. Capture is taken in
    // handlePointerMove once the pointer travelled past the tap slop along the scrub axis.
    const session: ScrubSession = {
      pointerId: event.pointerId ?? 0,
      startCoord,
      lastCoord: startCoord,
      stepRemainder: 0,
      currentValue: config.value,
      atBoundary: initialBoundary,
      pointerCaptured: false,
    };
    this.#session = session;
    config.onScrubbingChange(true);

    // Without capture a release outside this element never reaches onPointerUp; end the
    // session then so later hover moves of the same pointer do not keep scrubbing.
    this.stopReleaseWatch();
    this.#stopReleaseWatch = DomInteractionController.watchPointerRelease(session.pointerId, () => {
      this.#stopReleaseWatch = null;
      if (this.#session !== session) {
        return;
      }
      this.#session = null;
      config.onScrubbingChange(false);
    });
  }

  handlePointerMove(
    event: ScrubPointerEvent,
    config: {
      readonly enabled: boolean;
      readonly axis: "horizontal" | "vertical";
      readonly min?: number | undefined;
      readonly max?: number | undefined;
      readonly step: number;
      readonly pixelsPerStep: number;
      readonly sensitivity: number;
      readonly coarseMultiplier: number;
      readonly fineMultiplier: number;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onValueChange: (nextValue: number) => void;
    },
  ): void {
    const session = this.#session;
    if (!config.enabled || session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    const currentCoord = config.axis === "vertical" ? event.clientY : event.clientX;
    if (
      !session.pointerCaptured &&
      Math.abs(currentCoord - session.startCoord) >= ScrubDragController.CAPTURE_SLOP_PX
    ) {
      session.pointerCaptured = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, session.pointerId);
    }

    const deltaPx =
      config.axis === "vertical"
        ? session.lastCoord - currentCoord
        : currentCoord - session.lastCoord;
    session.lastCoord = currentCoord;

    let modifierMultiplier = 1;
    if (event.shiftKey === true) {
      modifierMultiplier = config.coarseMultiplier;
    } else if (event.altKey === true) {
      modifierMultiplier = config.fineMultiplier;
    }

    const stepDelta = (deltaPx * config.sensitivity * modifierMultiplier) / config.pixelsPerStep;
    session.stepRemainder += stepDelta;

    const wholeSteps = Math.trunc(session.stepRemainder);
    if (wholeSteps === 0) {
      return;
    }

    session.stepRemainder -= wholeSteps;
    const rawNext = ScrubDragController.#roundDecimalDrift(
      session.currentValue + wholeSteps * config.step,
    );
    const { clamped, hitBoundary } = ScrubDragController.#clampNumeric(
      rawNext,
      config.min,
      config.max,
    );

    if (hitBoundary && !session.atBoundary) {
      session.atBoundary = true;
      config.onHaptic("boundary");
    } else if (!hitBoundary) {
      session.atBoundary = false;
    }

    if (clamped !== session.currentValue) {
      session.currentValue = clamped;
      config.onHaptic("selection");
      config.onValueChange(clamped);
    }
  }

  handlePointerEnd(
    event: ScrubPointerEvent,
    onScrubbingChange: (scrubbing: boolean) => void,
  ): void {
    const session = this.#session;
    if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    this.stopReleaseWatch();
    this.#session = null;
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
    onScrubbingChange(false);
  }
}
