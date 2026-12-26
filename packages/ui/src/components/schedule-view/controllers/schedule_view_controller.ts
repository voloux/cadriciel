import { TemporalController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { scheduleViewModes } from "../constants/schedule_view_modes.js";
import { ScheduleViewModel } from "../models/schedule_view_model.js";
import { snapScheduleMinutes } from "../utils/snap_schedule_minutes.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { ScheduleCreateDragState } from "../types/schedule_create_drag_state.js";
import type { ScheduleEvent } from "../types/schedule_event.js";
import type { SchedulePendingFocus } from "../types/schedule_pending_focus.js";
import type { SchedulePointerEvent } from "../types/schedule_pointer_event.js";
import type { ScheduleSlotRequest } from "../types/schedule_slot_request.js";
import type { ScheduleViewMode } from "../types/schedule_view_mode.js";
import type { ScheduleViewModelOptions } from "../types/schedule_view_model_options.js";
import type { ScheduleViewState } from "../types/schedule_view_state.js";

export class ScheduleViewController extends TemporalController<ScheduleViewModel> {
  /** Later than this, the focus may be wanted elsewhere already. */
  static readonly #FOCUS_TTL_MS = 1000;

  #createDragState: ScheduleCreateDragState | null = null;
  #dayStep: number | null = null;
  #pendingFocus: SchedulePendingFocus | null = null;

  constructor(modelOrOptions: ScheduleViewModel | ScheduleViewModelOptions) {
    super(
      modelOrOptions instanceof ScheduleViewModel
        ? modelOrOptions
        : new ScheduleViewModel(modelOrOptions),
    );
  }

  override getState(): Readonly<ScheduleViewState> {
    return this.model.getState();
  }

  syncOptions(options: ScheduleViewModelOptions): void {
    this.model.syncOptions(options);
  }

  countLanes(): number {
    return this.model.countLanes();
  }

  /** Lets a week scroll as soon as its area is narrower than all days need at least. */
  measureWeek(width: number, leastWidth: number): void {
    if (width > 0) {
      this.model.setHasRoomForWeek(width >= leastWidth);
    }
  }

  /**
   * Call this when the days have been laid out. A week that is wider than the schedule opens at the
   * current day, and shows the same days as before when their width changes.
   */
  alignWeek(
    daysNode: unknown,
    week: {
      readonly isScrolling: boolean;
      readonly dayStep: number;
      readonly firstDayIndex: number;
      readonly isRtl: boolean;
    },
  ): void {
    const previousStep = this.#dayStep;
    this.#dayStep = week.isScrolling ? week.dayStep : null;
    if (!week.isScrolling || previousStep === week.dayStep) {
      return;
    }
    const firstDay =
      previousStep === null
        ? week.firstDayIndex
        : Math.abs(DomInteractionController.readScrollOffset(daysNode).x) / previousStep;
    if (firstDay > 0) {
      DomInteractionController.scrollToInlineOffset(
        daysNode,
        Math.round(firstDay * week.dayStep),
        week.isRtl,
      );
    }
  }

  /** Lets an event keep the focus that the keyboard is about to move to another day. */
  requestEventFocus(eventId: string, sourceEvents: readonly ScheduleEvent[]): void {
    this.#pendingFocus = { eventId, sourceEvents, requestedAt: Date.now() };
  }

  consumePendingFocus(
    events: readonly ScheduleEvent[],
    eventNodes: ReadonlyMap<string, unknown>,
  ): void {
    const pending = this.#pendingFocus;
    if (pending === null || pending.sourceEvents === events) {
      return;
    }
    this.#pendingFocus = null;
    if (Date.now() - pending.requestedAt <= ScheduleViewController.#FOCUS_TTL_MS) {
      const node = eventNodes.get(pending.eventId);
      DomInteractionController.focusDomElement(node);
      // Browsers leave parts of a focused element out of sight at the side.
      DomInteractionController.scrollIntoView(node);
    }
  }

  switchView(
    nextView: ScheduleViewMode,
    callbacks?: {
      readonly onViewChange?: ((view: ScheduleViewMode) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (nextView === this.getState().activeView) {
      return;
    }
    callbacks?.onHaptic?.("selection");
    this.model.setViewMode(nextView);
    callbacks?.onViewChange?.(nextView);
  }

  selectEvent(
    event: ScheduleEvent,
    callbacks?: {
      readonly onSelectEvent?: ((event: ScheduleEvent) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    callbacks?.onHaptic?.("selection");
    callbacks?.onSelectEvent?.(event);
  }

  createSlot(
    dayIndex: number,
    hour: number,
    callbacks?: {
      readonly onCreateSlot?: ((slot: ScheduleSlotRequest) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    // The end of the drag creates an event of its own.
    if (this.#createDragState?.dragged === true) {
      return;
    }
    callbacks?.onHaptic?.("impactLight");
    callbacks?.onCreateSlot?.({ dayIndex, startMinutes: hour * 60, endMinutes: (hour + 1) * 60 });
  }

  handleGridSwipe(
    dir: -1 | 1,
    callbacks?: {
      readonly onViewChange?: ((view: ScheduleViewMode) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    const delta = dir === -1 ? 1 : -1;
    if (state.activeView === "day" && state.dayLabels.length > 1) {
      this.model.shiftActiveDay(delta);
    } else if (state.activeView === "week") {
      this.switchView(delta === 1 ? "agenda" : "day", callbacks);
    }
  }

  handleTabKeyDown(
    currentIdx: number,
    event: { readonly key: string; readonly preventDefault: () => void },
    context: {
      readonly isRtl: boolean;
      readonly tabNodes: readonly unknown[];
      readonly onViewChange?: ((view: ScheduleViewMode) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    const rightDelta = context.isRtl ? -1 : 1;
    const delta = event.key === "ArrowRight" ? rightDelta : -rightDelta;
    const nextIdx = (currentIdx + delta + scheduleViewModes.length) % scheduleViewModes.length;
    const nextMode = scheduleViewModes[nextIdx];
    if (nextMode !== undefined) {
      this.switchView(nextMode.id, {
        onViewChange: context.onViewChange,
        onHaptic: context.onHaptic,
      });
      DomInteractionController.focusDomElement(context.tabNodes[nextIdx]);
    }
  }

  handleColumnPointerDown(
    dayIndex: number,
    event: SchedulePointerEvent,
    context: { readonly hasOnCreateSlot: boolean; readonly gesturesEnabled: boolean },
  ): void {
    if (
      !context.hasOnCreateSlot ||
      !context.gesturesEnabled ||
      DragOwnershipController.isSecondaryPress(event)
    ) {
      return;
    }
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.height <= 0) {
      return;
    }
    const state = this.model.getState();
    const startMinutes = state.startHour * 60;
    const endMinutes = state.endHour * 60;
    const totalMinutesSpan = (state.endHour - state.startHour) * 60;
    const relY = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    const rawMin = startMinutes + (relY / rect.height) * totalMinutesSpan;
    const snapped = Math.max(
      startMinutes,
      Math.min(endMinutes - state.snapInterval, snapScheduleMinutes(rawMin, state.snapInterval)),
    );
    this.#createDragState = {
      pointerId: event.pointerId ?? 0,
      dayIndex,
      anchorMinutes: snapped,
      currentMinutes: snapped,
      gridTop: rect.top,
      gridHeight: rect.height,
      dragged: false,
    };
  }

  handleColumnPointerMove(
    event: SchedulePointerEvent,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    const drag = this.#createDragState;
    if (drag === null || drag.pointerId !== (event.pointerId ?? 0)) {
      return;
    }
    const state = this.model.getState();
    const startMinutes = state.startHour * 60;
    const endMinutes = state.endHour * 60;
    const totalMinutesSpan = (state.endHour - state.startHour) * 60;
    const relY = Math.max(0, Math.min(drag.gridHeight, event.clientY - drag.gridTop));
    const rawMin = startMinutes + (relY / Math.max(1, drag.gridHeight)) * totalMinutesSpan;
    const snapped = Math.max(
      startMinutes,
      Math.min(endMinutes - state.snapInterval, snapScheduleMinutes(rawMin, state.snapInterval)),
    );
    if (snapped !== drag.currentMinutes) {
      if (!drag.dragged) {
        // The day keeps the pointer then, so that nothing around it is dragged as well.
        DomInteractionController.safeSetPointerCapture(event.currentTarget, drag.pointerId);
      }
      const updated: ScheduleCreateDragState = { ...drag, currentMinutes: snapped, dragged: true };
      this.#createDragState = updated;
      this.model.setCreateDrag(updated);
      onHaptic?.("selection");
    }
  }

  handleColumnPointerEnd(
    event: SchedulePointerEvent,
    callbacks?: {
      readonly onCreateSlot?: ((slot: ScheduleSlotRequest) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const drag = this.#endCreateDrag(event);
    if (drag?.dragged === true && callbacks?.onCreateSlot !== undefined) {
      const state = this.model.getState();
      const endMinutes = state.endHour * 60;
      DomInteractionController.ignoreClickAfterDrag();
      const rangeStart = Math.min(drag.anchorMinutes, drag.currentMinutes);
      const rangeEnd = Math.min(
        endMinutes,
        Math.max(drag.anchorMinutes, drag.currentMinutes) + state.snapInterval,
      );
      callbacks.onHaptic?.("snap");
      callbacks.onCreateSlot({
        dayIndex: drag.dayIndex,
        startMinutes: rangeStart,
        endMinutes: rangeEnd,
      });
    }
  }

  /**
   * A mouse that is released beside the day still creates an event. A finger is only taken away by
   * the browser, for example to scroll the page.
   */
  handleColumnPointerCancel(
    event: SchedulePointerEvent,
    callbacks?: {
      readonly onCreateSlot?: ((slot: ScheduleSlotRequest) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (DragOwnershipController.isReleased(event)) {
      this.handleColumnPointerEnd(event, callbacks);
    } else {
      this.#endCreateDrag(event);
    }
  }

  #endCreateDrag(event: SchedulePointerEvent): ScheduleCreateDragState | null {
    const drag = this.#createDragState;
    if (drag === null || drag.pointerId !== (event.pointerId ?? 0)) {
      return null;
    }
    this.#createDragState = null;
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, drag.pointerId);
    this.model.setCreateDrag(null);
    return drag;
  }

  setHoveredEventId(eventId: string | null): void {
    this.model.setHoveredEventId(eventId);
  }

  clearHoveredEventId(eventId: string): void {
    this.model.clearHoveredEventId(eventId);
  }

  setMovingEventId(eventId: string | null): void {
    this.model.setMovingEventId(eventId);
  }

  setFocusedTabIdx(idx: number | null): void {
    this.model.setFocusedTabIdx(idx);
  }

  clearFocusedTabIdx(idx: number): void {
    this.model.clearFocusedTabIdx(idx);
  }

  protected override onUnmount(): void {
    this.#dayStep = null;
    this.#pendingFocus = null;
    this.#createDragState = null;
  }
}
