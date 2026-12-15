import type { SemanticTone } from "@voloux/tokens";

export interface CalendarEventMarker {
  readonly date: string;
  readonly tone?: SemanticTone | undefined;
  readonly label?: string | undefined;
}
