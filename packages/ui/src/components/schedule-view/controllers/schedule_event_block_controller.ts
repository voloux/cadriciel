import { BaseController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController, EdgeScrollController } from "../../../shared/index.js";
import { ScheduleEventBlockModel } from "../models/schedule_event_block_model.js";
import { snapScheduleMinutes } from "../utils/snap_schedule_minutes.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { ScheduleEvent } from "../types/schedule_event.js";
import type { ScheduleEventBlockState } from "../types/schedule_event_block_state.js";
import type { ScheduleEventKeyEvent } from "../types/schedule_event_key_event.js";
import type { ScheduleEventMoveContext } from "../types/schedule_event_move_context.js";
import type { ScheduleEventMoveSession } from "../types/schedule_event_move_session.js";
import type { SchedulePointerEvent } from "../types/schedule_pointer_event.js";

export class ScheduleEventBlockController extends BaseController<
  ScheduleEventBlockState,
  ScheduleEventBlockModel
> {
  readonly #edgeScroll = new EdgeScrollController();
  #moveSession: ScheduleEventMoveSession | null = null;

  constructor(model: ScheduleEventBlockModel = new ScheduleEventBlockModel()) {
    super(model);
  }

  setLiveDurationMinutes(durationMinutes: number | null): void {
    this.model.setLiveDurationMinutes(durationMinutes);
  }

  /** Call this before the resize handle ends a drag that was not released. */
  handleResizeCancel(pointerEvent: SchedulePointerEvent): void {
    if (!DragOwnershipController.isReleased(pointerEvent)) {
      this.model.setLiveDurationMinutes(null);
    }
  }

  /** Returns the duration that was chosen with the handle, or `null` when nothing has changed. */
  finishResize(durationMinutes: number): number | null {
    const { liveDurationMinutes } = this.getState();
    this.model.setLiveDurationMinutes(null);
    return liveDurationMinutes === durationMinutes ? null : liveDurationMinutes;
  }

  handleSelect(event: ScheduleEvent, onSelect: (event: ScheduleEvent) => void): void {
    if (this.#moveSession?.moved !== true) {
      onSelect(event);
    }
  }

  handleMovePointerDown(
    pointerEvent: SchedulePointerEvent,
    context: {
      readonly gesturesEnabled: boolean;
      readonly hasOnMoveEvent: boolean;
      readonly event: ScheduleEvent;
      /** The part of a day's width that the event takes beside others at the same time. */
      readonly dayShare: number;
      readonly daySpacing: number;
      readonly daysNode: unknown;
      readonly isRtl: boolean;
    },
  ): void {
    if (
      !context.hasOnMoveEvent ||
      !context.gesturesEnabled ||
      DragOwnershipController.isSecondaryPress(pointerEvent)
    ) {
      return;
    }
    pointerEvent.stopPropagation?.();
    const rect = pointerEvent.currentTarget?.getBoundingClientRect?.();
    this.#moveSession = {
      pointerId: pointerEvent.pointerId ?? 0,
      startX: pointerEvent.clientX,
      startY: pointerEvent.clientY,
      initialStartMinutes: context.event.startMinutes,
      initialDayIndex: context.event.dayIndex ?? 0,
      dayStep:
        rect !== undefined && rect.width > 0
          ? rect.width / context.dayShare + context.daySpacing
          : 120,
      moved: false,
      lastStartMinutes: context.event.startMinutes,
      lastDayIndex: context.event.dayIndex ?? 0,
    };
    this.#edgeScroll.begin(context.daysNode, context.isRtl);
  }

  handleMovePointerMove(
    pointerEvent: SchedulePointerEvent,
    context: ScheduleEventMoveContext,
  ): void {
    const session = this.#moveSession;
    if (session === null || session.pointerId !== pointerEvent.pointerId) {
      return;
    }
    pointerEvent.stopPropagation?.();
    const dy = pointerEvent.clientY - session.startY;
    const dx = pointerEvent.clientX - session.startX;
    if (!session.moved) {
      if (Math.hypot(dx, dy) < 4) {
        return;
      }
      session.moved = true;
      DomInteractionController.safeSetPointerCapture(pointerEvent.currentTarget, session.pointerId);
      this.model.setIsMoving(true);
      context.onMovingChange(true);
      context.onHaptic?.("dragStart");
    }
    this.#moveTo(pointerEvent.clientX, pointerEvent.clientY, context);
  }

  /** Finds the time and day below the pointer, also while the week scrolls. */
  #moveTo(clientX: number, clientY: number, context: ScheduleEventMoveContext): void {
    const session = this.#moveSession;
    if (session === null) {
      return;
    }
    const dx = clientX - session.startX + this.#edgeScroll.readDistance().x;
    const dy = clientY - session.startY;
    const deltaMin = dy / Math.max(0.01, context.pxPerMinute);
    const maxStart = Math.max(context.startMinutes, context.endMinutes - context.durationMinutes);
    const nextStart = Math.max(
      context.startMinutes,
      Math.min(
        maxStart,
        snapScheduleMinutes(session.initialStartMinutes + deltaMin, context.snapInterval),
      ),
    );

    const daySign = context.isRtl ? -1 : 1;
    let nextDay = session.initialDayIndex;
    if (context.isWeekView && context.dayCount > 1) {
      const dayDelta = Math.round((dx * daySign) / Math.max(24, session.dayStep));
      nextDay = Math.max(0, Math.min(context.dayCount - 1, session.initialDayIndex + dayDelta));
      this.#edgeScroll.follow({
        axis: "x",
        pointerPos: clientX,
        edgePx: context.autoScrollEdgePx,
        onScroll: () => {
          this.#moveTo(clientX, clientY, context);
        },
      });
    }

    if (nextStart !== session.lastStartMinutes || nextDay !== session.lastDayIndex) {
      session.lastStartMinutes = nextStart;
      session.lastDayIndex = nextDay;
      this.model.setLivePosition(
        nextStart,
        (nextDay - session.initialDayIndex) * session.dayStep * daySign,
      );
      context.onHaptic?.("snap");
    }
  }

  handleMovePointerEnd(
    pointerEvent: SchedulePointerEvent,
    context: {
      readonly eventId: string;
      readonly isWeekView: boolean;
      readonly onMoveEvent?:
        | ((eventId: string, nextStartMinutes: number, nextDayIndex?: number) => void)
        | undefined;
      readonly onMovingChange: (isMoving: boolean) => void;
    },
  ): void {
    const session = this.#endMove(pointerEvent, context.onMovingChange);
    if (
      session !== null &&
      (session.lastStartMinutes !== session.initialStartMinutes ||
        session.lastDayIndex !== session.initialDayIndex)
    ) {
      context.onMoveEvent?.(
        context.eventId,
        session.lastStartMinutes,
        context.isWeekView ? session.lastDayIndex : undefined,
      );
    }
  }

  /**
   * A mouse that is released beside the schedule still moves the event. A finger is only taken away
   * by the browser, for example when a message covers the page.
   */
  handleMovePointerCancel(
    pointerEvent: SchedulePointerEvent,
    context: Parameters<ScheduleEventBlockController["handleMovePointerEnd"]>[1],
  ): void {
    if (DragOwnershipController.isReleased(pointerEvent)) {
      this.handleMovePointerEnd(pointerEvent, context);
    } else {
      this.#endMove(pointerEvent, context.onMovingChange);
    }
  }

  #endMove(
    pointerEvent: SchedulePointerEvent,
    onMovingChange: (isMoving: boolean) => void,
  ): ScheduleEventMoveSession | null {
    const session = this.#moveSession;
    if (session === null || session.pointerId !== pointerEvent.pointerId) {
      return null;
    }
    pointerEvent.stopPropagation?.();
    DomInteractionController.safeReleasePointerCapture(
      pointerEvent.currentTarget,
      pointerEvent.pointerId,
    );
    this.#moveSession = null;
    this.#edgeScroll.end();
    this.model.resetMoveState();
    if (!session.moved) {
      return null;
    }
    onMovingChange(false);
    return session;
  }

  /** Runs a step of the arrow keys, unless the event is at the end of its way already. */
  #step(
    isPossible: boolean,
    onHaptic: ((event: HapticEvent) => void) | undefined,
    onStep: () => void,
  ): void {
    onHaptic?.(isPossible ? "snap" : "boundary");
    if (isPossible) {
      onStep();
    }
  }

  handleEventKeyDown(
    keyEvent: ScheduleEventKeyEvent,
    context: {
      readonly event: ScheduleEvent;
      readonly startMinutes: number;
      readonly endMinutes: number;
      readonly durationMinutes: number;
      readonly maxDurationMinutes: number;
      readonly snapInterval: number;
      readonly isWeekView: boolean;
      readonly dayCount: number;
      readonly isRtl: boolean;
      readonly onMoveEvent?:
        | ((eventId: string, nextStartMinutes: number, nextDayIndex?: number) => void)
        | undefined;
      readonly onResizeEvent?: ((eventId: string, nextDurationMinutes: number) => void) | undefined;
      /** Runs before the event goes to another day, where it is drawn anew. */
      readonly onLeaveDay: () => void;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (isBrowserShortcut(keyEvent)) {
      return;
    }
    if (keyEvent.shiftKey === true && context.onResizeEvent !== undefined) {
      if (keyEvent.key === "ArrowDown") {
        keyEvent.preventDefault();
        const nextDur = Math.min(
          context.maxDurationMinutes,
          context.durationMinutes + context.snapInterval,
        );
        this.#step(nextDur !== context.durationMinutes, context.onHaptic, () => {
          context.onResizeEvent?.(context.event.id, nextDur);
        });
        return;
      }
      if (keyEvent.key === "ArrowUp") {
        keyEvent.preventDefault();
        const nextDur = Math.max(
          context.snapInterval,
          context.durationMinutes - context.snapInterval,
        );
        this.#step(nextDur !== context.durationMinutes, context.onHaptic, () => {
          context.onResizeEvent?.(context.event.id, nextDur);
        });
        return;
      }
    }

    if (context.onMoveEvent !== undefined) {
      const maxStart = Math.max(context.startMinutes, context.endMinutes - context.durationMinutes);
      if (keyEvent.key === "ArrowDown") {
        keyEvent.preventDefault();
        const nextStart = Math.min(maxStart, context.event.startMinutes + context.snapInterval);
        this.#step(nextStart !== context.event.startMinutes, context.onHaptic, () => {
          context.onMoveEvent?.(context.event.id, nextStart, context.event.dayIndex);
        });
        return;
      }
      if (keyEvent.key === "ArrowUp") {
        keyEvent.preventDefault();
        const nextStart = Math.max(
          context.startMinutes,
          context.event.startMinutes - context.snapInterval,
        );
        this.#step(nextStart !== context.event.startMinutes, context.onHaptic, () => {
          context.onMoveEvent?.(context.event.id, nextStart, context.event.dayIndex);
        });
        return;
      }
      if (context.isWeekView && (keyEvent.key === "ArrowLeft" || keyEvent.key === "ArrowRight")) {
        keyEvent.preventDefault();
        const delta = (keyEvent.key === "ArrowRight" ? 1 : -1) * (context.isRtl ? -1 : 1);
        const currentDay = context.event.dayIndex ?? 0;
        const nextDay = Math.max(0, Math.min(context.dayCount - 1, currentDay + delta));
        this.#step(nextDay !== currentDay, context.onHaptic, () => {
          context.onLeaveDay();
          context.onMoveEvent?.(context.event.id, context.event.startMinutes, nextDay);
        });
      }
    }
  }

  protected override onUnmount(): void {
    this.#edgeScroll.end();
    this.#moveSession = null;
  }
}
