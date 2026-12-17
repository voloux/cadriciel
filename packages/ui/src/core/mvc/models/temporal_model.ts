import { BaseModel } from "./base_model.js";

import type { TemporalState } from "../types/temporal_state.js";

export class TemporalModel extends BaseModel<TemporalState> {
  constructor(initial?: Partial<TemporalState>) {
    const now = new Date();
    super({
      viewYear: initial?.viewYear ?? now.getFullYear(),
      viewMonth: initial?.viewMonth ?? now.getMonth(),
      selectedIso: initial?.selectedIso ?? null,
      focusedIso: initial?.focusedIso ?? null,
      open: initial?.open ?? false,
    });
  }

  setViewMonth(year: number, month: number): void {
    const normalized = new Date(Date.UTC(year, month, 1));
    const nextYear = normalized.getUTCFullYear();
    const nextMonth = normalized.getUTCMonth();
    this.updateState((prev) =>
      prev.viewYear === nextYear && prev.viewMonth === nextMonth
        ? prev
        : { ...prev, viewYear: nextYear, viewMonth: nextMonth },
    );
  }

  setSelectedIso(iso: string | null): void {
    this.updateState((prev) => (prev.selectedIso === iso ? prev : { ...prev, selectedIso: iso }));
  }

  setFocusedIso(iso: string | null): void {
    this.updateState((prev) => (prev.focusedIso === iso ? prev : { ...prev, focusedIso: iso }));
  }

  setOpen(open: boolean): void {
    this.updateState((prev) => (prev.open === open ? prev : { ...prev, open }));
  }
}
