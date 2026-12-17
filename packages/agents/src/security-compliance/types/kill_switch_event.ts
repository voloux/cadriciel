import type { KillSwitchScope } from "./kill_switch_scope.js";

export interface KillSwitchEvent {
  readonly scope: KillSwitchScope;
  readonly targetId: string;
  readonly reason: string;
  readonly triggeredBy: string;
  readonly triggeredAtMs: number;
  readonly active: boolean;
}
