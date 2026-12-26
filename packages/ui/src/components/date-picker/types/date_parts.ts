import type { DateSegment } from "./date_segment.js";

/** A date that may be incomplete, or no real day yet. January is month 1. */
export type DateParts = Readonly<Record<DateSegment, number | null>>;
