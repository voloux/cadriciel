import { BaseModel } from "@voloux/ui/core";

import type { DiffCommentTarget } from "../types/diff_comment_target.js";
import type { DiffDisplayRow } from "../types/diff_display_row.js";
import type { DiffViewerMode } from "../types/diff_viewer_mode.js";
import type { DiffViewerOptions } from "../types/diff_viewer_options.js";
import type { DiffViewerState } from "../types/diff_viewer_state.js";

export class DiffViewerModel extends BaseModel<DiffViewerState> {
  static readonly MIN_SPLIT_PERCENT = 25;
  static readonly MAX_SPLIT_PERCENT = 75;
  static readonly DEFAULT_SPLIT_PERCENT = 50;
  /** Used until the real width has been measured. */
  static readonly DEFAULT_SPLIT_SPAN = 600;

  constructor(options: DiffViewerOptions = {}) {
    super({
      internalMode: options.defaultMode ?? "unified",
      controlledMode: options.mode,
      expandedFoldIds: new Set<string>(),
      hoveredRowKey: null,
      focusedCommentRowKey: null,
      splitPercent: DiffViewerModel.DEFAULT_SPLIT_PERCENT,
      splitSpan: DiffViewerModel.DEFAULT_SPLIT_SPAN,
      isSplitSpanMeasured: false,
      activeHunkIndex: null,
      commentDragRange: null,
    });
  }

  static clampSplitPercentFromPx(px: number, span: number): number {
    return Math.max(
      DiffViewerModel.MIN_SPLIT_PERCENT,
      Math.min(DiffViewerModel.MAX_SPLIT_PERCENT, (px / span) * 100),
    );
  }

  static computeHunkKeys(rows: readonly DiffDisplayRow[]): readonly string[] {
    const keys: string[] = [];
    let inHunk = false;
    for (const row of rows) {
      if (row.kind === "line" && row.type !== "equal") {
        if (!inHunk) {
          keys.push(row.key);
          inHunk = true;
        }
      } else {
        inHunk = false;
      }
    }
    return keys;
  }

  syncOptions(options: DiffViewerOptions): void {
    this.syncStateSilent((prev) =>
      prev.controlledMode === options.mode ? prev : { ...prev, controlledMode: options.mode },
    );
  }

  getActiveMode(): DiffViewerMode {
    const current = this.getState();
    return current.controlledMode ?? current.internalMode;
  }

  selectMode(nextMode: DiffViewerMode): void {
    const current = this.getState();
    if (current.controlledMode === undefined && current.internalMode !== nextMode) {
      this.setState({ ...current, internalMode: nextMode });
    }
  }

  expandFold(foldId: string): void {
    const current = this.getState();
    if (current.expandedFoldIds.has(foldId)) {
      return;
    }
    const next = new Set(current.expandedFoldIds);
    next.add(foldId);
    this.setState({ ...current, expandedFoldIds: next });
  }

  setHoveredRowKey(rowKey: string | null): void {
    const current = this.getState();
    if (current.hoveredRowKey === rowKey) {
      return;
    }
    this.setState({ ...current, hoveredRowKey: rowKey });
  }

  clearHoveredRowKey(rowKey: string): void {
    const current = this.getState();
    if (current.hoveredRowKey !== rowKey) {
      return;
    }
    this.setState({ ...current, hoveredRowKey: null });
  }

  setFocusedCommentRowKey(rowKey: string | null): void {
    const current = this.getState();
    if (current.focusedCommentRowKey === rowKey) {
      return;
    }
    this.setState({ ...current, focusedCommentRowKey: rowKey });
  }

  clearFocusedCommentRowKey(rowKey: string): void {
    const current = this.getState();
    if (current.focusedCommentRowKey !== rowKey) {
      return;
    }
    this.setState({ ...current, focusedCommentRowKey: null });
  }

  setSplitSpan(span: number): void {
    const current = this.getState();
    if (span > 0) {
      this.setState({ ...current, splitSpan: span, isSplitSpanMeasured: true });
    }
  }

  /** Whether two columns fit, which is assumed until the width is known. */
  hasRoomForSplit(minimumSpan: number): boolean {
    const { splitSpan, isSplitSpanMeasured } = this.getState();
    return !isSplitSpanMeasured || splitSpan >= minimumSpan;
  }

  setSplitPercentFromPx(px: number): number {
    const current = this.getState();
    const nextPercent = DiffViewerModel.clampSplitPercentFromPx(px, current.splitSpan);
    if (current.splitPercent !== nextPercent) {
      this.setState({ ...current, splitPercent: nextPercent });
    }
    return nextPercent;
  }

  navigateHunk(direction: "next" | "previous", hunkCount: number): boolean {
    if (hunkCount <= 0) {
      return false;
    }
    const current = this.getState();
    const prevIdx = current.activeHunkIndex;
    let nextIdx: number;
    if (direction === "next") {
      nextIdx = prevIdx === null ? 0 : Math.min(hunkCount - 1, prevIdx + 1);
    } else {
      nextIdx = prevIdx === null ? hunkCount - 1 : Math.max(0, prevIdx - 1);
    }
    const changed = nextIdx !== prevIdx;
    if (changed) {
      this.setState({ ...current, activeHunkIndex: nextIdx });
    }
    return changed;
  }

  computeActiveHunkKey(hunkKeys: readonly string[]): string | null {
    const idx = this.getState().activeHunkIndex;
    if (idx !== null && idx >= 0 && idx < hunkKeys.length) {
      return hunkKeys[idx] ?? null;
    }
    return null;
  }

  startCommentDrag(side: "old" | "new", lineNumber: number): void {
    const current = this.getState();
    this.setState({
      ...current,
      commentDragRange: { side, anchorLine: lineNumber, currentLine: lineNumber, dragged: false },
    });
  }

  extendCommentDrag(side: "old" | "new", lineNumber: number): boolean {
    const current = this.getState();
    const drag = current.commentDragRange;
    if (drag === null || drag.side !== side || drag.currentLine === lineNumber) {
      return false;
    }
    this.setState({
      ...current,
      commentDragRange: {
        side,
        anchorLine: drag.anchorLine,
        currentLine: lineNumber,
        dragged: true,
      },
    });
    return true;
  }

  finishCommentDrag(rows: readonly DiffDisplayRow[]): DiffCommentTarget | null {
    const current = this.getState();
    const drag = current.commentDragRange;
    if (drag === null) {
      return null;
    }
    this.setState({ ...current, commentDragRange: null });
    if (!drag.dragged) {
      return null;
    }
    const minLine = Math.min(drag.anchorLine, drag.currentLine);
    const maxLine = Math.max(drag.anchorLine, drag.currentLine);
    const selectedLines: string[] = [];
    for (const row of rows) {
      if (row.kind !== "line") {
        continue;
      }
      const lineNum = drag.side === "old" ? row.oldLineNumber : row.newLineNumber;
      if (lineNum !== null && lineNum >= minLine && lineNum <= maxLine) {
        selectedLines.push(row.content);
      }
    }
    return { side: drag.side, lineNumber: minLine, content: selectedLines.join("\n") };
  }

  cancelCommentDrag(): void {
    const current = this.getState();
    if (current.commentDragRange === null) {
      return;
    }
    this.setState({ ...current, commentDragRange: null });
  }

  isLineInCommentDrag(side: "old" | "new", lineNumber: number | null): boolean {
    const drag = this.getState().commentDragRange;
    if (drag === null || drag.side !== side || lineNumber === null) {
      return false;
    }
    const minLine = Math.min(drag.anchorLine, drag.currentLine);
    const maxLine = Math.max(drag.anchorLine, drag.currentLine);
    return lineNumber >= minLine && lineNumber <= maxLine;
  }
}
