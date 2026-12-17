import type { TimelineItem } from "./timeline_item.js";

export interface TimelineItemRowProps {
  readonly item: TimelineItem;
  readonly isLast: boolean;
  readonly isHorizontal: boolean;
  readonly isExpanded: boolean;
  readonly detailsId: string;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onToggle: (itemId: string) => void;
}
