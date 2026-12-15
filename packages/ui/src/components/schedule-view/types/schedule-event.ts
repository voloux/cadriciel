import type { SemanticTone } from "@voloux/ui/tokens";

export interface ScheduleEvent {
  readonly id: string;
  readonly title: string;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly dayIndex?: number | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly subtitle?: string | undefined;
}
