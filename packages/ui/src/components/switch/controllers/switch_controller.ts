import { BaseController, GesturePhysicsController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { SwitchModel } from "../models/switch_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SwitchDragSession } from "../types/switch_drag_session.js";
import type { SwitchPointerEvent } from "../types/switch_pointer_event.js";
import type { SwitchState } from "../types/switch_state.js";
import type { SwitchSyncOptions } from "../types/switch_sync_options.js";

export class SwitchController extends BaseController<SwitchState, SwitchModel> {
  #onCheckedChange: ((checked: boolean) => void) | undefined;
  #dragSession: SwitchDragSession | null = null;
  #suppressNextPress = false;

  constructor(initialCheckedOrModel?: boolean | SwitchModel, controlled = false) {
    super(
      initialCheckedOrModel instanceof SwitchModel
        ? initialCheckedOrModel
        : new SwitchModel(initialCheckedOrModel ?? false, controlled),
    );
  }

  static resolveTranslateSign(direction: "ltr" | "rtl"): -1 | 1 {
    return GesturePhysicsController.resolveLogicalDirection("end", direction) === "left" ? -1 : 1;
  }

  syncOptions(options: SwitchSyncOptions): void {
    this.#onCheckedChange = options.onCheckedChange;
    this.model.syncExternal(options);
  }

  commitChecked(next: boolean, onTactile?: () => void): boolean {
    if (!this.model.commitChecked(next)) {
      return false;
    }
    onTactile?.();
    this.#onCheckedChange?.(next);
    return true;
  }

  handlePress(onTactile?: () => void): boolean {
    if (this.#suppressNextPress) {
      this.#suppressNextPress = false;
      return false;
    }
    const state = this.model.getState();
    if (this.model.isEffectivelyDisabled()) {
      return false;
    }
    return this.commitChecked(!state.checked, onTactile);
  }

  clearPressSuppression(): void {
    this.#suppressNextPress = false;
  }

  handlePressIn(): void {
    this.#suppressNextPress = false;
    this.model.setPressed(true);
  }

  handlePressOut(): void {
    this.model.setPressed(false);
  }

  handleHoverIn(): void {
    this.model.setHovered(true);
  }

  handleHoverOut(): void {
    this.model.setHovered(false);
    this.model.setPressed(false);
  }

  handleFocus(focusVisible: boolean): void {
    this.model.setFocused(focusVisible);
  }

  handleBlur(): void {
    this.model.setFocused(false);
    this.model.setPressed(false);
  }

  handleTrackPointerDown(event: SwitchPointerEvent, dragEnabled: boolean): void {
    if (
      !dragEnabled ||
      event.clientX === undefined ||
      DragOwnershipController.isSecondaryPress(event)
    ) {
      return;
    }
    const isChecked = this.model.getState().checked;
    this.#dragSession = {
      pointerId: event.pointerId ?? 1,
      startX: event.clientX,
      initialChecked: isChecked,
      dragged: false,
      latestProgress: isChecked ? 1 : 0,
    };
  }

  handleTrackPointerMove(
    event: SwitchPointerEvent,
    options: {
      readonly dragEnabled: boolean;
      readonly translateDistance: number;
      readonly translateSign: -1 | 1;
    },
  ): void {
    const session = this.#dragSession;
    const pointerId = event.pointerId ?? 1;
    if (
      !options.dragEnabled ||
      session === null ||
      session.pointerId !== pointerId ||
      event.clientX === undefined
    ) {
      return;
    }
    const deltaX = (event.clientX - session.startX) * options.translateSign;
    if (!session.dragged) {
      if (Math.abs(deltaX) < 4) {
        return;
      }
      session.dragged = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, session.pointerId);
    }
    const base = session.initialChecked ? 1 : 0;
    const nextProgress = Math.max(
      0,
      Math.min(1, base + deltaX / Math.max(1, options.translateDistance)),
    );
    session.latestProgress = nextProgress;
    this.model.setDragProgress(nextProgress);
  }

  handleTrackPointerEnd(event: SwitchPointerEvent, onTactile?: () => void): void {
    const session = this.#dragSession;
    const pointerId = event.pointerId ?? 1;
    if (session === null || session.pointerId !== pointerId) {
      return;
    }
    if (session.dragged) {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, session.pointerId);
      this.#suppressNextPress = true;
      const nextChecked = session.latestProgress >= 0.5;
      if (nextChecked !== session.initialChecked) {
        this.commitChecked(nextChecked, onTactile);
      }
    }
    this.#dragSession = null;
    this.model.setDragProgress(null);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }

  protected override onUnmount(): void {
    this.#dragSession = null;
    this.#suppressNextPress = false;
  }
}
