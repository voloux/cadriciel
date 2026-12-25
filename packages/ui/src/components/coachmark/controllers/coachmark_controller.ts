import { BaseController, BrowserNodeGuard } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { CoachmarkModel } from "../models/coachmark_model.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { ViewportSize } from "@voloux/ui/primitives";

import type { CoachmarkFollowOptions } from "../types/coachmark_follow_options.js";
import type { CoachmarkState } from "../types/coachmark_state.js";
import type { CoachmarkStep } from "../types/coachmark_step.js";

export class CoachmarkController extends BaseController<CoachmarkState, CoachmarkModel> {
  static readonly DEFAULT_SPOTLIGHT_PADDING = 8;
  static readonly ZERO_RECT: BoundingRect = { x: 0, y: 0, width: 0, height: 0 };
  /** Distance between the card and the spotlight, and between the card and the window's edges. */
  static readonly CARD_GAP = 12;

  #followed: CoachmarkFollowOptions | null = null;
  #target: unknown = null;
  #hasMovedOn = false;
  #glideEnd = 0;
  #frame: number | null = null;

  constructor(modelOrDefaultStep?: CoachmarkModel | number) {
    super(
      modelOrDefaultStep instanceof CoachmarkModel
        ? modelOrDefaultStep
        : new CoachmarkModel(modelOrDefaultStep ?? 0),
    );
  }

  static clampStep(step: number, stepCount: number): number {
    const maxStepIndex = Math.max(0, stepCount - 1);
    return Math.min(maxStepIndex, Math.max(0, step));
  }

  static hasTarget(step: CoachmarkStep): boolean {
    return step.targetRef !== undefined || (step.targetSelector ?? "").length > 0;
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

  /** Scrolls to the target, unless all of it can be seen already. */
  static scrollTargetIntoView(targetEl: unknown, reducedMotion: boolean): void {
    const reveal = (): void => {
      DomInteractionController.scrollIntoView(targetEl, {
        isCentered: true,
        isSmooth: !reducedMotion,
      });
    };
    const view = BrowserNodeGuard.isElement(targetEl) ? targetEl.ownerDocument.defaultView : null;
    if (
      !BrowserNodeGuard.isElement(targetEl) ||
      view === null ||
      !("IntersectionObserver" in view)
    ) {
      reveal();
      return;
    }
    // Knows about everything that cuts off the target, such as a scroll area around it.
    const observer = new view.IntersectionObserver((entries) => {
      observer.disconnect();
      if (entries.some(({ intersectionRatio }) => intersectionRatio < 0.99)) {
        reveal();
      }
    });
    observer.observe(targetEl);
  }

  /**
   * The target and the space around it, as far as they lie inside of the window. Without a target
   * the spotlight closes in the middle of the window.
   */
  static computeSpotlightRect(
    targetRect: BoundingRect | null,
    spotlightPad: number,
    viewport?: ViewportSize,
  ): BoundingRect {
    if (targetRect === null) {
      const { width: roomX, height: roomY } = viewport ?? CoachmarkController.ZERO_RECT;
      return { x: roomX / 2, y: roomY / 2, width: 0, height: 0 };
    }
    const { width: endX = Infinity, height: endY = Infinity } = viewport ?? {};
    const { x, y, width, height } = targetRect;
    const left = Math.min(endX, Math.max(0, x - spotlightPad));
    const top = Math.min(endY, Math.max(0, y - spotlightPad));
    const right = Math.max(left, Math.min(endX, x + width + spotlightPad));
    const bottom = Math.max(top, Math.min(endY, y + height + spotlightPad));
    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  /** The place of the card in the middle of the window, for steps without a visible target. */
  static computeCenteredPosition(
    cardRect: BoundingRect,
    viewport: ViewportSize,
  ): { readonly x: number; readonly y: number } {
    const center = (room: number, size: number): number =>
      Math.max(CoachmarkController.CARD_GAP, Math.round((room - size) / 2));
    return {
      x: center(viewport.width, cardRect.width),
      y: center(viewport.height, cardRect.height),
    };
  }

  commitStep(nextIndex: number, stepCount: number, isControlled: boolean): number {
    const clamped = CoachmarkController.clampStep(nextIndex, stepCount);
    if (!isControlled) {
      this.model.setUncontrolledStep(clamped);
    }
    return clamped;
  }

  /**
   * Looks for the target of a step now and in every frame, until `stopFollowing`: the page can
   * scroll, move the target, replace it, or add it later.
   */
  followTarget(options: CoachmarkFollowOptions): void {
    if (this.#followed !== null && this.#followed.stepIndex !== options.stepIndex) {
      this.#hasMovedOn = true;
    }
    this.#followed = options;
    this.#look();
  }

  /** Keeps the spotlight where it is while the tour fades out. */
  stopFollowing(): void {
    if (this.#frame !== null && "cancelAnimationFrame" in globalThis) {
      globalThis.cancelAnimationFrame(this.#frame);
    }
    this.#frame = null;
    this.#followed = null;
    this.#target = null;
    this.model.endGlide();
  }

  /** Lets the next tour begin at its first step. */
  restart(defaultStep: number): void {
    this.model.restart(defaultStep);
  }

  handleCardMeasure(rect: BoundingRect): void {
    if (rect.width > 0 && rect.height > 0) {
      this.model.setCardRect(rect);
    }
  }

  protected override onUnmount(): void {
    this.stopFollowing();
  }

  #look(): void {
    if (this.#followed === null) {
      return;
    }
    const target = CoachmarkController.resolveStepTarget(this.#followed.step) ?? null;
    if (target !== this.#target) {
      this.#target = target;
      this.#hasMovedOn = true;
      CoachmarkController.scrollTargetIntoView(target, this.#followed.glideMs === 0);
    }
    if (target === null) {
      this.#place(target, null);
    } else {
      DomInteractionController.measureElement(
        target,
        (rect) => {
          this.#place(target, rect);
        },
        () => {
          this.#place(target, null);
        },
      );
    }
    if (this.#frame === null && "requestAnimationFrame" in globalThis) {
      this.#frame = globalThis.requestAnimationFrame(() => {
        this.#frame = null;
        this.#look();
      });
    }
  }

  #place(target: unknown, rect: BoundingRect | null): void {
    // React Native can answer after the tour has moved on.
    if (this.#followed === null || target !== this.#target) {
      return;
    }
    const { glideMs, viewport } = this.#followed;
    const { hasLookedForTarget, targetRect } = this.getState();
    const now = Date.now();
    if (this.#hasMovedOn) {
      this.#hasMovedOn = false;
      // The page scrolls to a target outside of the window, and the spotlight comes with it.
      const isInWindow =
        rect === null ||
        (rect.x >= 0 &&
          rect.y >= 0 &&
          rect.x + rect.width <= viewport.width &&
          rect.y + rect.height <= viewport.height);
      this.#glideEnd = hasLookedForTarget && isInWindow ? now + glideMs : 0;
    } else if (rect?.x !== targetRect?.x || rect?.y !== targetRect?.y) {
      this.#glideEnd = 0;
    }
    this.model.setTarget(rect, now < this.#glideEnd);
  }
}
