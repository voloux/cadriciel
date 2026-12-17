import type { TooltipGroupPhase } from "./tooltip_group_phase.js";

export interface TooltipGroupState {
  readonly activeId: string | null;
  readonly phase: TooltipGroupPhase;
  readonly lastClosedAtMs: number;
}
