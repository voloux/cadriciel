import { BaseModel } from "@voloux/ui/core";

import type { ScheduleEventBlockState } from "../types/schedule_event_block_state.js";

export class ScheduleEventBlockModel extends BaseModel<ScheduleEventBlockState> {
  constructor() {
    super({ liveStartMinutes: null, liveDurationMinutes: null, isMoving: false });
  }

  setLiveStartMinutes(liveStartMinutes: number | null): void {
    this.updateState((prev) =>
      prev.liveStartMinutes === liveStartMinutes ? prev : { ...prev, liveStartMinutes },
    );
  }

  setLiveDurationMinutes(liveDurationMinutes: number | null): void {
    this.updateState((prev) =>
      prev.liveDurationMinutes === liveDurationMinutes ? prev : { ...prev, liveDurationMinutes },
    );
  }

  setIsMoving(isMoving: boolean): void {
    this.updateState((prev) => (prev.isMoving === isMoving ? prev : { ...prev, isMoving }));
  }

  resetMoveState(): void {
    this.updateState((prev) =>
      !prev.isMoving && prev.liveStartMinutes === null
        ? prev
        : { ...prev, isMoving: false, liveStartMinutes: null },
    );
  }
}
