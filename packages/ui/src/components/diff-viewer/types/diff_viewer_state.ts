import type { DiffCommentDragRange } from "./diff_comment_drag_range.js";
import type { DiffViewerMode } from "./diff_viewer_mode.js";

export interface DiffViewerState {
  readonly internalMode: DiffViewerMode;
  readonly controlledMode: DiffViewerMode | undefined;
  readonly expandedFoldIds: ReadonlySet<string>;
  readonly hoveredRowKey: string | null;
  readonly focusedCommentRowKey: string | null;
  readonly splitPercent: number;
  /** Width of both sides together, in pixels. */
  readonly splitSpan: number;
  readonly isSplitSpanMeasured: boolean;
  readonly activeHunkIndex: number | null;
  readonly commentDragRange: DiffCommentDragRange | null;
}
