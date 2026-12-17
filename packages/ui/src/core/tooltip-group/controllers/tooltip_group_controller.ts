import { BaseController } from "../../mvc/index.js";
import { TooltipGroupModel } from "../models/tooltip_group_model.js";

import type { TooltipEnterResult } from "../types/tooltip_enter_result.js";
import type { TooltipGroupOptions } from "../types/tooltip_group_options.js";
import type { TooltipGroupPhase } from "../types/tooltip_group_phase.js";
import type { TooltipGroupState } from "../types/tooltip_group_state.js";

export class TooltipGroupController extends BaseController<TooltipGroupState, TooltipGroupModel> {
  constructor(modelOrOptions?: TooltipGroupModel | TooltipGroupOptions) {
    super(
      modelOrOptions instanceof TooltipGroupModel
        ? modelOrOptions
        : new TooltipGroupModel(modelOrOptions),
    );
  }

  getActiveId(): string | null {
    return this.model.getActiveId();
  }

  getPhase(): TooltipGroupPhase {
    return this.model.getPhase();
  }

  enter(id: string, timestampMs: number): TooltipEnterResult {
    return this.model.enter(id, timestampMs);
  }

  commitOpen(id: string, timestampMs: number): string | null {
    return this.model.commitOpen(id, timestampMs);
  }

  leave(id: string, timestampMs: number): void {
    this.model.leave(id, timestampMs);
  }

  tick(timestampMs: number): TooltipGroupPhase {
    return this.model.tick(timestampMs);
  }
}
