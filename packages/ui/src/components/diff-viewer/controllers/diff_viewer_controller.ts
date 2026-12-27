import { BaseController, isBrowserShortcut, matchesShortcutKey } from "@voloux/ui/core";

import { CodeTokenizer, DomInteractionController } from "../../../shared/index.js";
import { DiffViewerModel } from "../models/diff_viewer_model.js";
import { buildDiffRows } from "../utils/build_diff_rows.js";
import { buildSplitDisplayRows } from "../utils/build_split_display_rows.js";
import { inferDiffLanguage } from "../utils/infer_diff_language.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { CodeSyntaxToken } from "../../../shared/index.js";
import type { DiffCommentTarget } from "../types/diff_comment_target.js";
import type { DiffDisplayRow } from "../types/diff_display_row.js";
import type { DiffRowsResult } from "../types/diff_rows_result.js";
import type { DiffSplitDisplayRow } from "../types/diff_split_display_row.js";
import type { DiffViewerMode } from "../types/diff_viewer_mode.js";
import type { DiffViewerOptions } from "../types/diff_viewer_options.js";
import type { DiffViewerState } from "../types/diff_viewer_state.js";

export class DiffViewerController extends BaseController<DiffViewerState, DiffViewerModel> {
  static create(options: DiffViewerOptions = {}): DiffViewerController {
    return new DiffViewerController(new DiffViewerModel(options));
  }

  syncOptions(options: DiffViewerOptions): void {
    this.model.syncOptions(options);
  }

  getActiveMode(): DiffViewerMode {
    return this.model.getActiveMode();
  }

  buildDiffData(
    before: string,
    after: string,
    contextLines: number,
    expandedFoldIds: ReadonlySet<string> = this.getState().expandedFoldIds,
  ): DiffRowsResult {
    return buildDiffRows({ before, after, contextLines, expandedFoldIds });
  }

  buildSplitRows(rows: readonly DiffDisplayRow[]): readonly DiffSplitDisplayRow[] {
    return buildSplitDisplayRows(rows);
  }

  computeHunkKeys(rows: readonly DiffDisplayRow[]): readonly string[] {
    return DiffViewerModel.computeHunkKeys(rows);
  }

  computeActiveHunkKey(hunkKeys: readonly string[]): string | null {
    return this.model.computeActiveHunkKey(hunkKeys);
  }

  tokenizeRows(
    rows: readonly DiffDisplayRow[],
    title: string | undefined,
  ): ReadonlyMap<string, readonly CodeSyntaxToken[]> {
    const language = inferDiffLanguage(title);
    const byRowKey = new Map<string, readonly CodeSyntaxToken[]>();
    for (const row of rows) {
      if (row.kind === "line") {
        byRowKey.set(
          row.key,
          row.content.length === 0 ? [] : CodeTokenizer.tokenizeCodeLine(row.content, language),
        );
      }
    }
    return byRowKey;
  }

  selectMode(
    nextMode: DiffViewerMode,
    options: {
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
      readonly onModeChange?: ((mode: DiffViewerMode) => void) | undefined;
      readonly onActiveElementChange?: ((node: unknown) => void) | undefined;
      readonly modeNode?: unknown;
    },
  ): void {
    const isNew = nextMode !== this.getActiveMode();
    this.model.selectMode(nextMode);
    if (options.onActiveElementChange !== undefined) {
      options.onActiveElementChange(options.modeNode ?? null);
    }
    if (isNew) {
      options.onHaptic?.("selection");
      options.onModeChange?.(nextMode);
    }
  }

  handleModeKeyDown(
    event: { readonly key: string; readonly preventDefault: () => void },
    modeOption: DiffViewerMode,
    modeButtonNodes: Readonly<Record<DiffViewerMode, unknown>>,
    options: {
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
      readonly onModeChange?: ((mode: DiffViewerMode) => void) | undefined;
      readonly onActiveElementChange?: ((node: unknown) => void) | undefined;
    },
  ): void {
    if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || isBrowserShortcut(event)) {
      return;
    }
    event.preventDefault();
    const nextMode: DiffViewerMode = modeOption === "unified" ? "split" : "unified";
    const nextNode = modeButtonNodes[nextMode];
    this.selectMode(nextMode, { ...options, modeNode: nextNode });
    DomInteractionController.focusDomElement(nextNode);
  }

  expandFold(foldId: string, onHaptic?: (event: HapticEvent) => void): void {
    onHaptic?.("selection");
    this.model.expandFold(foldId);
  }

  handleViewerKeyDown(
    event: {
      readonly key: string;
      readonly code?: string | undefined;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly altKey: boolean;
      readonly preventDefault: () => void;
    },
    hunkKeys: readonly string[],
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    // Leave browser and OS shortcuts (Cmd/Ctrl+P, Ctrl+N, Alt+N...) alone.
    if (hunkKeys.length === 0 || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (matchesShortcutKey(event, "n")) {
      event.preventDefault();
      const changed = this.model.navigateHunk("next", hunkKeys.length);
      onHaptic?.(changed ? "selection" : "boundary");
      return;
    }
    if (matchesShortcutKey(event, "p")) {
      event.preventDefault();
      const changed = this.model.navigateHunk("previous", hunkKeys.length);
      onHaptic?.(changed ? "selection" : "boundary");
    }
  }

  setHoveredRowKey(rowKey: string | null): void {
    this.model.setHoveredRowKey(rowKey);
  }

  clearHoveredRowKey(rowKey: string): void {
    this.model.clearHoveredRowKey(rowKey);
  }

  setFocusedCommentRowKey(rowKey: string | null): void {
    this.model.setFocusedCommentRowKey(rowKey);
  }

  clearFocusedCommentRowKey(rowKey: string): void {
    this.model.clearFocusedCommentRowKey(rowKey);
  }

  hasRoomForSplit(minimumSpan: number): boolean {
    return this.model.hasRoomForSplit(minimumSpan);
  }

  setSplitSpan(span: number): void {
    this.model.setSplitSpan(span);
  }

  setSplitPercentFromPx(px: number): number {
    return this.model.setSplitPercentFromPx(px);
  }

  formatSplitHud(px: number): string {
    const pct = Math.round(
      DiffViewerModel.clampSplitPercentFromPx(px, this.model.getState().splitSpan),
    );
    return `${String(pct)}% / ${String(100 - pct)}%`;
  }

  startCommentDrag(side: "old" | "new", lineNumber: number, hasCommentHandler: boolean): void {
    if (!hasCommentHandler) {
      return;
    }
    this.model.startCommentDrag(side, lineNumber);
  }

  extendCommentDrag(
    side: "old" | "new",
    lineNumber: number,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    const extended = this.model.extendCommentDrag(side, lineNumber);
    if (extended) {
      onHaptic?.("selection");
    }
  }

  finishCommentDrag(
    rows: readonly DiffDisplayRow[],
    onAddComment: ((target: DiffCommentTarget) => void) | undefined,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    const target = this.model.finishCommentDrag(rows);
    if (target === null || onAddComment === undefined) {
      return;
    }
    onHaptic?.("snap");
    onAddComment(target);
  }

  cancelCommentDrag(): void {
    this.model.cancelCommentDrag();
  }

  isLineInCommentDrag(side: "old" | "new", lineNumber: number | null): boolean {
    return this.model.isLineInCommentDrag(side, lineNumber);
  }
}
