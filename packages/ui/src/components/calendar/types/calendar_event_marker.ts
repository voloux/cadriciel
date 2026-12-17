import type { SemanticTone } from "@voloux/ui/tokens";

export interface CalendarEventMarker {
  readonly date: string;
  readonly tone?: SemanticTone | undefined;
  readonly label?: string | undefined;
}
