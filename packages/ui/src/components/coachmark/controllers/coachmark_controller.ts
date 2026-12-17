import { BaseController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { CoachmarkModel } from "../models/coachmark_model.js";

import type { BoundingRect } from "@voloux/ui/core";

import type { CoachmarkControlId } from "../types/coachmark_control_id.js";
import type { CoachmarkState } from "../types/coachmark_state.js";
import type { CoachmarkStep } from "../types/coachmark_step.js";

export class CoachmarkController extends BaseController<CoachmarkState, CoachmarkModel> {
  static readonly DEFAULT_SPOTLIGHT_PADDING = 8;
  static readonly ZERO_RECT: BoundingRect = { x: 0, y: 0, width: 0, height: 0 };

  constructor(modelOrDefaultStep?: CoachmarkModel | number) {
    super(
      modelOrDefaultStep instanceof CoachmarkModel
        ? modelOrDefaultStep
        : new CoachmarkModel(modelOrDefaultStep ?? 0),
    );
  }

  static getHostWindow(): Window | undefined {
    if ("window" in globalThis && CoachmarkController.#isHostWindow(globalThis.window)) {
      return globalThis.window;
    }
    return undefined;
  }

  static #isHostWindow(value: Window | null | undefined): value is Window {
    return value !== undefined && value !== null;
  }

  static clampStep(step: number, stepCount: number): number {
    const maxStepIndex = Math.max(0, stepCount - 1);
    return Math.min(maxStepIndex, Math.max(0, step));
  }

  static resolveStepTarget(step: CoachmarkStep | undefined): unknown {
    if (step === undefined) {
      return null;
    }
    if (step.targetRef !== undefined && step.targetRef.current !== null) {
      return step.targetRef.current;
    }
    if (step.targetSelector !== undefined && step.targetSelector.length > 0) {
      const doc = DomInteractionController.getHostDocument();
      if (doc !== undefined) {
        try {
          return doc.querySelector(step.targetSelector);
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  static readElementRect(node: unknown): BoundingRect | null {
    if (!CoachmarkController.#hasBoundingRect(node)) {
      return null;
    }
    const rect = node.getBoundingClientRect();
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }

  static scrollTargetIntoView(targetEl: unknown, reducedMotion: boolean): void {
    if (!CoachmarkController.#hasScrollIntoView(targetEl)) {
      return;
    }
    try {
      targetEl.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    } catch {
      // Ignore scrollIntoView errors in non-browser test environments.
    }
  }

  static computeSpotlightRect(targetRect: BoundingRect | null, spotlightPad: number): BoundingRect {
    if (targetRect === null) {
      return CoachmarkController.ZERO_RECT;
    }
    return {
      x: Math.max(0, targetRect.x - spotlightPad),
      y: Math.max(0, targetRect.y - spotlightPad),
      width: Math.max(0, targetRect.width + spotlightPad * 2),
      height: Math.max(0, targetRect.height + spotlightPad * 2),
    };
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

  static #hasScrollIntoView(
    node: unknown,
  ): node is {
    readonly scrollIntoView: (options?: {
      readonly behavior?: "auto" | "smooth";
      readonly block?: "center" | "nearest" | "start" | "end";
    }) => void;
  } {
    return (
      typeof node === "object" &&
      node !== null &&
      "scrollIntoView" in node &&
      typeof node.scrollIntoView === "function"
    );
  }

  commitStep(nextIndex: number, stepCount: number, isControlled: boolean): number {
    const clamped = CoachmarkController.clampStep(nextIndex, stepCount);
    if (!isControlled) {
      this.model.setUncontrolledStep(clamped);
    }
    return clamped;
  }

  setTargetRect(rect: BoundingRect | null): void {
    this.model.setTargetRect(rect);
  }

  handleCardMeasure(rect: BoundingRect): void {
    if (rect.width > 0 && rect.height > 0) {
      this.model.setCardRect(rect);
    }
  }

  handleHoverIn(control: CoachmarkControlId): void {
    this.model.setHoveredBtn(control);
  }

  handleHoverOut(control: CoachmarkControlId): void {
    if (this.getState().hoveredBtn === control) {
      this.model.setHoveredBtn(null);
    }
  }

  handleFocus(control: CoachmarkControlId, focusVisible: boolean): void {
    this.model.setFocusedBtn(focusVisible ? control : null);
  }

  handleBlur(control: CoachmarkControlId): void {
    if (this.getState().focusedBtn === control) {
      this.model.setFocusedBtn(null);
    }
  }
}
