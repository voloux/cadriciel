import { BaseController } from "./base_controller.js";

import type { TemporalModel } from "../models/temporal_model.js";
import type { TemporalState } from "../types/temporal_state.js";

export class TemporalController<
  TModel extends TemporalModel = TemporalModel,
> extends BaseController<TemporalState, TModel> {
  navigateMonth(deltaMonths: number): void {
    const state = this.model.getState();
    this.model.setViewMonth(state.viewYear, state.viewMonth + deltaMonths);
  }

  setViewMonth(year: number, month: number): void {
    this.model.setViewMonth(year, month);
  }

  selectDate(iso: string | null): void {
    this.model.setSelectedIso(iso);
  }

  focusDate(iso: string | null): void {
    this.model.setFocusedIso(iso);
  }

  setOpen(open: boolean): void {
    this.model.setOpen(open);
  }
}
