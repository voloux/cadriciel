import type { CalendarEventMarker } from "./calendar_event_marker.js";

export interface CalendarEventEntry {
  readonly key: string;
  readonly marker: CalendarEventMarker;
}
