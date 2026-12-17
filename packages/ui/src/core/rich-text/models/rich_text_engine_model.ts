import { BaseModel } from "../../mvc/index.js";
import { RichTextBlockFactory } from "../utils/rich_text_block_factory.js";
import { RichTextFormatEngine } from "../utils/rich_text_format_engine.js";
import { RichTextInlineEngine } from "../utils/rich_text_inline_engine.js";
import { RichTextPositionEngine } from "../utils/rich_text_position_engine.js";
import { RichTextSourceEditor } from "../utils/rich_text_source_editor.js";
import { RichTextSourceHighlighter } from "../utils/rich_text_source_highlighter.js";

import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextEngineState } from "../types/rich_text_engine_state.js";
import type { RichTextFormattingState } from "../types/rich_text_formatting_state.js";
import type { RichTextInputMode } from "../types/rich_text_input_mode.js";
import type { RichTextMark } from "../types/rich_text_mark.js";
import type { RichTextSelection } from "../types/rich_text_selection.js";
import type { RichTextSourceSegment } from "../types/rich_text_source_segment.js";
import type { RichTextSourceSelection } from "../types/rich_text_source_selection.js";

/** Holds editor state and derives toolbar formatting and slash-menu queries from it. */
export class RichTextEngineModel extends BaseModel<RichTextEngineState> {
  static readonly #SLASH_PATTERN = /(?:^|\s)\/([\p{L}\p{N}-]{0,24})$/u;

  constructor(mode: RichTextInputMode, document: RichTextDocument, source: string) {
    const selection = RichTextPositionEngine.collapsed(RichTextPositionEngine.endOf(document));
    const segments = mode === "source" ? RichTextSourceHighlighter.highlight(source) : [];
    const sourceSelection = { start: source.length, end: source.length };
    super({
      mode,
      document,
      selection,
      storedMarks: null,
      source,
      sourceSelection,
      segments,
      formatting:
        mode === "source"
          ? RichTextEngineModel.sourceFormatting(source, segments, sourceSelection)
          : RichTextFormatEngine.formattingState(document, selection, null),
      slashQuery: null,
      canUndo: false,
      canRedo: false,
      composing: false,
      renderKey: 0,
      revision: 0,
      disabled: false,
      readOnly: false,
    });
  }

  static slashQueryFor(document: RichTextDocument, selection: RichTextSelection): string | null {
    if (!RichTextPositionEngine.isCollapsed(selection)) {
      return null;
    }
    const block = document.blocks[selection.focus.block];
    if (block === undefined || block.type === "code" || block.type === "divider") {
      return null;
    }
    const before = RichTextBlockFactory.textOf(block).slice(0, selection.focus.offset);
    const format = RichTextInlineEngine.formatAt(block.spans, selection.focus.offset);
    if (format.marks.includes("code")) {
      return null;
    }
    return RichTextEngineModel.#SLASH_PATTERN.exec(before)?.[1] ?? null;
  }

  static sourceSlashQuery(source: string, selection: RichTextSourceSelection): string | null {
    if (selection.start !== selection.end) {
      return null;
    }
    const lineStart = source.lastIndexOf("\n", selection.start - 1) + 1;
    const before = source.slice(lineStart, selection.start);
    return RichTextEngineModel.#SLASH_PATTERN.exec(before)?.[1] ?? null;
  }

  static sourceFormatting(
    source: string,
    segments: readonly RichTextSourceSegment[],
    selection: RichTextSourceSelection,
  ): RichTextFormattingState {
    const probe = selection.end > selection.start ? selection.start + 1 : selection.start;
    const segment = RichTextSourceHighlighter.segmentAt(segments, probe);
    const lineStart = source.lastIndexOf("\n", selection.start - 1) + 1;
    const lineEnd = source.indexOf("\n", selection.start);
    const line = source.slice(lineStart, lineEnd === -1 ? source.length : lineEnd);
    const lineType = RichTextSourceEditor.lineTypeOf(line);
    const blockType = segment?.blockType === "code" ? "code" : lineType;
    const isList = blockType === "bullet" || blockType === "ordered" || blockType === "task";
    return {
      marks: segment === undefined || segment.syntax ? [] : segment.marks,
      blockType,
      link: segment?.link,
      canIndent: isList,
      canOutdent: isList && /^[ \t]+/u.test(line),
      inCodeBlock: blockType === "code",
    };
  }

  /** Replaces the document and selection, re-deriving formatting and the slash query. */
  applyDocument(
    document: RichTextDocument,
    selection: RichTextSelection,
    storedMarks: readonly RichTextMark[] | null,
    history: { readonly canUndo: boolean; readonly canRedo: boolean },
    options: {
      readonly silent?: boolean | undefined;
      readonly bumpRenderKey?: boolean | undefined;
    } = {},
  ): void {
    const clamped = RichTextPositionEngine.clampSelection(document, selection);
    const updater = (prev: Readonly<RichTextEngineState>): RichTextEngineState => ({
      ...prev,
      document,
      selection: clamped,
      storedMarks,
      formatting: RichTextFormatEngine.formattingState(document, clamped, storedMarks),
      slashQuery: RichTextEngineModel.slashQueryFor(document, clamped),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      composing: false,
      renderKey: options.bumpRenderKey === true ? prev.renderKey + 1 : prev.renderKey,
      revision: prev.document === document ? prev.revision : prev.revision + 1,
    });
    if (options.silent === true) {
      this.syncStateSilent(updater);
    } else {
      this.updateState(updater);
    }
  }

  setSelection(selection: RichTextSelection, storedMarks: readonly RichTextMark[] | null): void {
    this.updateState((prev) => {
      const clamped = RichTextPositionEngine.clampSelection(prev.document, selection);
      if (
        RichTextPositionEngine.selectionEquals(prev.selection, clamped) &&
        prev.storedMarks === storedMarks
      ) {
        return prev;
      }
      return {
        ...prev,
        selection: clamped,
        storedMarks,
        formatting: RichTextFormatEngine.formattingState(prev.document, clamped, storedMarks),
        slashQuery: RichTextEngineModel.slashQueryFor(prev.document, clamped),
      };
    });
  }

  applySource(
    source: string,
    selection: RichTextSourceSelection,
    document: RichTextDocument,
    history: { readonly canUndo: boolean; readonly canRedo: boolean },
    silent = false,
  ): void {
    const updater = (prev: Readonly<RichTextEngineState>): RichTextEngineState => {
      const segments =
        prev.source === source ? prev.segments : RichTextSourceHighlighter.highlight(source);
      return {
        ...prev,
        source,
        sourceSelection: selection,
        segments,
        document,
        formatting: RichTextEngineModel.sourceFormatting(source, segments, selection),
        slashQuery: RichTextEngineModel.sourceSlashQuery(source, selection),
        canUndo: history.canUndo,
        canRedo: history.canRedo,
        revision: prev.source === source ? prev.revision : prev.revision + 1,
      };
    };
    if (silent) {
      this.syncStateSilent(updater);
    } else {
      this.updateState(updater);
    }
  }

  setSourceSelection(selection: RichTextSourceSelection): void {
    this.updateState((prev) => {
      if (
        prev.sourceSelection.start === selection.start &&
        prev.sourceSelection.end === selection.end
      ) {
        return prev;
      }
      return {
        ...prev,
        sourceSelection: selection,
        formatting: RichTextEngineModel.sourceFormatting(prev.source, prev.segments, selection),
        slashQuery: RichTextEngineModel.sourceSlashQuery(prev.source, selection),
      };
    });
  }

  setComposing(composing: boolean): void {
    this.updateState((prev) => (prev.composing === composing ? prev : { ...prev, composing }));
  }

  bumpRenderKey(): void {
    this.updateState((prev) => ({ ...prev, renderKey: prev.renderKey + 1 }));
  }

  syncFlags(disabled: boolean, readOnly: boolean): void {
    this.syncStateSilent((prev) =>
      prev.disabled === disabled && prev.readOnly === readOnly
        ? prev
        : { ...prev, disabled, readOnly },
    );
  }
}
