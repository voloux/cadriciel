import { BaseController } from "../../mvc/index.js";
import { RichTextEngineModel } from "../models/rich_text_engine_model.js";
import { RichTextBlockFactory } from "../utils/rich_text_block_factory.js";
import { RichTextClipboardParser } from "../utils/rich_text_clipboard_parser.js";
import { RichTextEditEngine } from "../utils/rich_text_edit_engine.js";
import { RichTextFormatEngine } from "../utils/rich_text_format_engine.js";
import { RichTextHistoryStack } from "../utils/rich_text_history_stack.js";
import { RichTextInlineEngine } from "../utils/rich_text_inline_engine.js";
import { RichTextInputRuleEngine } from "../utils/rich_text_input_rule_engine.js";
import { RichTextLinkSanitizer } from "../utils/rich_text_link_sanitizer.js";
import { RichTextMarkdownParser } from "../utils/rich_text_markdown_parser.js";
import { RichTextMarkdownSerializer } from "../utils/rich_text_markdown_serializer.js";
import { RichTextPositionEngine } from "../utils/rich_text_position_engine.js";
import { RichTextSourceEditor } from "../utils/rich_text_source_editor.js";
import { RichTextTextBoundary } from "../utils/rich_text_text_boundary.js";

import type { RichTextCommand } from "../types/rich_text_command.js";
import type { RichTextCommandOutcome } from "../types/rich_text_command_outcome.js";
import type { RichTextCommitOptions } from "../types/rich_text_commit_options.js";
import type { RichTextDeleteUnit } from "../types/rich_text_delete_unit.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextEditKind } from "../types/rich_text_edit_kind.js";
import type { RichTextEditResult } from "../types/rich_text_edit_result.js";
import type { RichTextEngineOptions } from "../types/rich_text_engine_options.js";
import type { RichTextEngineState } from "../types/rich_text_engine_state.js";
import type { RichTextEngineSyncOptions } from "../types/rich_text_engine_sync_options.js";
import type { RichTextHistoryEntry } from "../types/rich_text_history_entry.js";
import type { RichTextMark } from "../types/rich_text_mark.js";
import type { RichTextPastePayload } from "../types/rich_text_paste_payload.js";
import type { RichTextPendingRuleRevert } from "../types/rich_text_pending_rule_revert.js";
import type { RichTextPosition } from "../types/rich_text_position.js";
import type { RichTextRange } from "../types/rich_text_range.js";
import type { RichTextSelection } from "../types/rich_text_selection.js";
import type { RichTextSourceEdit } from "../types/rich_text_source_edit.js";
import type { RichTextSourceSelection } from "../types/rich_text_source_selection.js";
import type { RichTextStats } from "../types/rich_text_stats.js";

/**
 * The headless rich text editing engine. It owns the document, selection, undo history, and
 * Markdown value, and exposes intent-level operations (typing, deleting, Enter, paste, IME
 * composition, and toolbar commands) that platform surfaces call. In `source` mode the same API
 * edits Markdown text directly for platforms without a rich editable surface.
 */
export class RichTextEngineController extends BaseController<
  RichTextEngineState,
  RichTextEngineModel
> {
  readonly #history = new RichTextHistoryStack();
  #onChange: ((markdown: string) => void) | undefined;
  #maxLength: number | undefined;
  #lastEmitted: string;
  #markdownCache: { readonly document: RichTextDocument; readonly markdown: string } | null = null;
  #statsCache: { readonly document: RichTextDocument; readonly stats: RichTextStats } | null = null;
  #pendingRuleRevert: RichTextPendingRuleRevert | null = null;

  constructor(options: RichTextEngineOptions) {
    const value = options.value ?? "";
    const document = RichTextMarkdownParser.parse(value);
    super(new RichTextEngineModel(options.mode, document, value));
    this.#onChange = options.onChange;
    this.#maxLength = options.maxLength;
    this.#lastEmitted = value;
    this.#markdownCache = { document, markdown: value };
  }

  static #now(): number {
    return Date.now();
  }

  // ---------------------------------------------------------------------------------------
  // Value synchronization
  // ---------------------------------------------------------------------------------------

  /** Called during render: adopts props and, in controlled mode, external value changes. */
  syncOptions(options: RichTextEngineSyncOptions): void {
    this.#onChange = options.onChange;
    this.#maxLength = options.maxLength;
    this.model.syncFlags(options.disabled, options.readOnly);
    if (!options.controlled || options.value === undefined || options.value === this.#lastEmitted) {
      return;
    }
    this.#replaceValue(options.value, true);
  }

  /** Replaces the whole value (for imperative resets); clears undo history. */
  setValue(markdown: string): void {
    if (markdown === this.getMarkdown()) {
      return;
    }
    this.#replaceValue(markdown, false);
  }

  #replaceValue(markdown: string, silent: boolean): void {
    this.#lastEmitted = markdown;
    this.#history.clear();
    this.#pendingRuleRevert = null;
    const state = this.getState();
    const document = RichTextMarkdownParser.parse(markdown);
    this.#markdownCache = { document, markdown };
    if (state.mode === "source") {
      const caret = Math.min(state.sourceSelection.end, markdown.length);
      this.model.applySource(
        markdown,
        { start: caret, end: caret },
        document,
        this.#flags(),
        silent,
      );
      return;
    }
    const selection = RichTextPositionEngine.clampSelection(document, state.selection);
    this.model.applyDocument(document, selection, null, this.#flags(), {
      silent,
      bumpRenderKey: true,
    });
  }

  getMarkdown(): string {
    const state = this.getState();
    if (state.mode === "source") {
      return state.source;
    }
    const cache = this.#markdownCache;
    if (cache?.document === state.document) {
      return cache.markdown;
    }
    const markdown = RichTextMarkdownSerializer.serialize(state.document);
    this.#markdownCache = { document: state.document, markdown };
    return markdown;
  }

  getStats(): RichTextStats {
    const document = this.getState().document;
    const cache = this.#statsCache;
    if (cache?.document === document) {
      return cache.stats;
    }
    const stats = RichTextEngineController.computeStats(document);
    this.#statsCache = { document, stats };
    return stats;
  }

  static computeStats(document: RichTextDocument): RichTextStats {
    let characters = 0;
    let words = 0;
    for (const block of document.blocks) {
      const text = RichTextBlockFactory.textOf(block);
      characters += RichTextTextBoundary.countCharacters(text.replaceAll("\n", ""));
      words += RichTextTextBoundary.countWords(text);
    }
    return { characters, words };
  }

  isEmpty(): boolean {
    const state = this.getState();
    return state.mode === "source"
      ? state.source.trim().length === 0
      : RichTextBlockFactory.isEmptyDocument(state.document);
  }

  getFragment(range?: RichTextRange): RichTextDocument {
    const state = this.getState();
    return RichTextEditEngine.sliceDocument(
      state.document,
      range ?? RichTextPositionEngine.toRange(state.selection),
    );
  }

  // ---------------------------------------------------------------------------------------
  // Commit pipeline
  // ---------------------------------------------------------------------------------------

  #flags(): { readonly canUndo: boolean; readonly canRedo: boolean } {
    return { canUndo: this.#history.canUndo(), canRedo: this.#history.canRedo() };
  }

  #entry(state: Readonly<RichTextEngineState>): RichTextHistoryEntry {
    return {
      document: state.document,
      selection: state.selection,
      source: state.source,
      sourceSelection: state.sourceSelection,
    };
  }

  #isEditable(): boolean {
    const state = this.getState();
    return !state.disabled && !state.readOnly;
  }

  #exceedsMaxLength(next: RichTextDocument, previous: RichTextDocument): boolean {
    const maxLength = this.#maxLength;
    if (maxLength === undefined) {
      return false;
    }
    const nextCount = RichTextEngineController.computeStats(next).characters;
    if (nextCount <= maxLength) {
      return false;
    }
    // Edits that shrink an over-limit document (for example after `maxLength` was lowered)
    // stay allowed so the user can always delete their way back under the limit.
    return nextCount > RichTextEngineController.computeStats(previous).characters;
  }

  #commit(result: RichTextEditResult, options: RichTextCommitOptions): boolean {
    const state = this.getState();
    if (
      result.document !== state.document &&
      this.#exceedsMaxLength(result.document, state.document)
    ) {
      return false;
    }
    if (result.document === state.document) {
      this.model.setSelection(result.selection, options.storedMarks ?? null);
      return true;
    }
    this.#history.record(
      this.#entry(state),
      options.kind,
      RichTextEngineController.#now(),
      result.selection.focus.block,
      options.breaksGroup === true,
    );
    if (options.keepRuleRevert !== true) {
      this.#pendingRuleRevert = null;
    }
    this.model.applyDocument(
      result.document,
      result.selection,
      options.storedMarks ?? null,
      this.#flags(),
      { bumpRenderKey: options.bumpRenderKey === true },
    );
    this.#emitChange();
    return true;
  }

  #emitChange(): void {
    const markdown = this.getMarkdown();
    if (markdown === this.#lastEmitted) {
      return;
    }
    this.#lastEmitted = markdown;
    this.#onChange?.(markdown);
  }

  // ---------------------------------------------------------------------------------------
  // Selection
  // ---------------------------------------------------------------------------------------

  setSelection(selection: RichTextSelection): void {
    const state = this.getState();
    const clamped = RichTextPositionEngine.clampSelection(state.document, selection);
    if (RichTextPositionEngine.selectionEquals(state.selection, clamped)) {
      return;
    }
    this.#history.seal();
    this.#pendingRuleRevert = null;
    this.model.setSelection(clamped, null);
  }

  selectAll(): void {
    const state = this.getState();
    if (state.mode === "source") {
      this.setSourceSelection({ start: 0, end: state.source.length });
      return;
    }
    this.setSelection(RichTextPositionEngine.selectAll(state.document));
  }

  // ---------------------------------------------------------------------------------------
  // Typing and deletion (document mode)
  // ---------------------------------------------------------------------------------------

  #typingFormat(
    state: Readonly<RichTextEngineState>,
    selection: RichTextSelection,
  ): { readonly marks: readonly RichTextMark[]; readonly link?: string | undefined } | undefined {
    if (state.storedMarks === null) {
      return undefined;
    }
    const range = RichTextPositionEngine.toRange(selection);
    const block = state.document.blocks[range.start.block];
    const link =
      block === undefined
        ? undefined
        : RichTextInlineEngine.typingFormatAt(block.spans, range.start.offset).link;
    return link === undefined ? { marks: state.storedMarks } : { marks: state.storedMarks, link };
  }

  /** Inserts typed text (optionally replacing `range`, as spellcheck replacements do). */
  insertText(text: string, range?: RichTextRange): boolean {
    if (!this.#isEditable() || text.length === 0) {
      return false;
    }
    const state = this.getState();
    const selection =
      range === undefined ? state.selection : { anchor: range.start, focus: range.end };
    const result = RichTextEditEngine.insertText(
      state.document,
      selection,
      text,
      this.#typingFormat(state, selection),
    );
    if (result === null) {
      return false;
    }
    const isSingleCharacter = RichTextTextBoundary.nextGraphemeOffset(text, 0) === text.length;
    const committed = this.#commit(result, {
      kind: isSingleCharacter ? "insert" : "other",
      breaksGroup: /\s/u.test(text),
    });
    if (committed && isSingleCharacter) {
      this.#applyInputRules(text);
    }
    return committed;
  }

  #applyInputRules(typed: string): void {
    const state = this.getState();
    const rule = RichTextInputRuleEngine.afterTextInput(state.document, state.selection, typed);
    if (rule === null) {
      return;
    }
    const before = this.#entry(state);
    const committed = this.#commit(rule, {
      kind: "other",
      storedMarks: rule.storedMarks ?? null,
      keepRuleRevert: true,
      breaksGroup: true,
    });
    if (committed) {
      const after = this.getState();
      this.#pendingRuleRevert = { before, document: after.document, selection: after.selection };
    }
  }

  deleteContent(
    direction: "backward" | "forward",
    unit: RichTextDeleteUnit = "character",
  ): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    const pending = this.#pendingRuleRevert;
    if (
      direction === "backward" &&
      unit === "character" &&
      pending !== null &&
      pending.document === state.document &&
      RichTextPositionEngine.selectionEquals(pending.selection, state.selection)
    ) {
      // Backspace right after a shortcut fired restores the literal text that triggered it.
      this.#pendingRuleRevert = null;
      return this.#commit(
        { document: pending.before.document, selection: pending.before.selection },
        { kind: "other", breaksGroup: true },
      );
    }
    const result =
      direction === "backward"
        ? RichTextEditEngine.deleteBackward(state.document, state.selection, unit)
        : RichTextEditEngine.deleteForward(state.document, state.selection, unit);
    if (result === null) {
      return false;
    }
    return this.#commit(result, { kind: "delete" });
  }

  deleteRange(range: RichTextRange): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    if (
      RichTextPositionEngine.coversDocument(state.document, {
        anchor: range.start,
        focus: range.end,
      })
    ) {
      return this.#commit(
        {
          document: RichTextBlockFactory.emptyDocument(),
          selection: RichTextPositionEngine.collapsed({ block: 0, offset: 0 }),
        },
        { kind: "other", breaksGroup: true },
      );
    }
    const deleted = RichTextEditEngine.deleteRange(state.document, range);
    return this.#commit(
      { document: deleted.document, selection: RichTextPositionEngine.collapsed(deleted.position) },
      { kind: "other", breaksGroup: true },
    );
  }

  insertParagraph(): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    let state = this.getState();
    const enterRule = RichTextInputRuleEngine.beforeParagraph(state.document, state.selection);
    if (enterRule !== null) {
      return this.#commit(enterRule, { kind: "other", breaksGroup: true });
    }
    const autolink = RichTextInputRuleEngine.autolinkBeforeCaret(state.document, state.selection);
    if (autolink !== null) {
      this.#commit(autolink, { kind: "other", breaksGroup: true });
      state = this.getState();
    }
    let carried: readonly RichTextMark[] | null = null;
    if (RichTextPositionEngine.isCollapsed(state.selection)) {
      const block = state.document.blocks[state.selection.focus.block];
      if (
        block !== undefined &&
        block.type !== "code" &&
        block.spans.length > 0 &&
        state.selection.focus.offset === RichTextBlockFactory.lengthOf(block)
      ) {
        const marks = RichTextInlineEngine.typingFormatAt(
          block.spans,
          state.selection.focus.offset,
        ).marks;
        carried = marks.length > 0 ? marks : null;
      }
    }
    const result = RichTextEditEngine.insertParagraph(state.document, state.selection);
    if (result === null) {
      return false;
    }
    const createdBlock = result.selection.focus.block !== state.selection.focus.block;
    return this.#commit(result, {
      kind: "other",
      breaksGroup: true,
      storedMarks: createdBlock ? carried : null,
    });
  }

  insertLineBreak(): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    const result = RichTextEditEngine.insertText(
      state.document,
      state.selection,
      "\n",
      this.#typingFormat(state, state.selection),
    );
    return result === null ? false : this.#commit(result, { kind: "other", breaksGroup: true });
  }

  /** Inserts a pasted or dropped fragment, truncating to plain text when `maxLength` requires. */
  insertFragment(payload: RichTextPastePayload, range?: RichTextRange): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    const selection =
      range === undefined ? state.selection : { anchor: range.start, focus: range.end };
    let fragment = payload.fragment;
    const maxLength = this.#maxLength;
    if (maxLength !== undefined) {
      const selected = RichTextEngineController.computeStats(
        RichTextEditEngine.sliceDocument(state.document, RichTextPositionEngine.toRange(selection)),
      ).characters;
      const allowed = maxLength - (this.getStats().characters - selected);
      const needed = RichTextEngineController.computeStats(fragment).characters;
      if (needed > allowed) {
        if (allowed <= 0) {
          return false;
        }
        const truncated = RichTextEngineController.#truncateGraphemes(payload.plainText, allowed);
        fragment = RichTextClipboardParser.fromPlainText(truncated, false);
      }
    }
    const result = RichTextEditEngine.insertFragment(state.document, selection, fragment);
    return result === null ? false : this.#commit(result, { kind: "other", breaksGroup: true });
  }

  static #truncateGraphemes(text: string, limit: number): string {
    let result = "";
    let count = 0;
    let index = 0;
    while (index < text.length && count < limit) {
      const next = RichTextTextBoundary.nextGraphemeOffset(text, index);
      const piece = text.slice(index, next);
      if (piece !== "\n") {
        count += 1;
      }
      result += piece;
      index = next;
    }
    return result;
  }

  /** Moves a range to a drop position (internal drag and drop) as one undo step. */
  moveRange(source: RichTextRange, target: RichTextPosition): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    if (
      RichTextPositionEngine.compare(target, source.start) >= 0 &&
      RichTextPositionEngine.compare(target, source.end) <= 0
    ) {
      return false;
    }
    const fragment = RichTextEditEngine.sliceDocument(state.document, source);
    const deleted = RichTextEditEngine.deleteRange(state.document, source);
    const mapped = RichTextPositionEngine.mapThroughDelete(target, source);
    const result = RichTextEditEngine.insertFragment(
      deleted.document,
      RichTextPositionEngine.collapsed(RichTextPositionEngine.clamp(deleted.document, mapped)),
      fragment,
    );
    return result === null ? false : this.#commit(result, { kind: "other", breaksGroup: true });
  }

  toggleTask(blockIndex: number): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    const document = RichTextFormatEngine.toggleTask(state.document, blockIndex);
    if (document === null) {
      return false;
    }
    return this.#commit(
      { document, selection: state.selection },
      { kind: "other", breaksGroup: true },
    );
  }

  // ---------------------------------------------------------------------------------------
  // IME composition and DOM reconciliation (document mode)
  // ---------------------------------------------------------------------------------------

  /**
   * Marks the start of IME composition. A selection inside one block is left for the browser to
   * replace (the reconcile diff adopts it); a selection spanning blocks is deleted up front so the
   * browser never merges block elements on its own.
   */
  beginComposition(): void {
    const state = this.getState();
    if (!this.#isEditable()) {
      return;
    }
    if (state.selection.anchor.block !== state.selection.focus.block) {
      const deleted = RichTextEditEngine.deleteSelection(state.document, state.selection);
      this.#commit(
        {
          document: deleted.document,
          selection: RichTextPositionEngine.collapsed(deleted.position),
        },
        { kind: "other", breaksGroup: true, bumpRenderKey: true },
      );
    }
    this.#pendingRuleRevert = null;
    this.model.setComposing(true);
  }

  /** Remounts every block so DOM the browser mutated outside the model is discarded. */
  refreshView(): void {
    this.model.bumpRenderKey();
  }

  endComposition(blockIndex: number, blockText: string, caret: RichTextPosition): void {
    this.reconcileBlockText(blockIndex, blockText, caret);
    this.model.setComposing(false);
  }

  /**
   * Adopts text the browser wrote directly into a block (IME composition, or an input event that
   * could not be intercepted), preserving formatting outside the changed region and running
   * as-you-type shortcuts when the change was a single typed character.
   */
  reconcileBlockText(blockIndex: number, blockText: string, caret: RichTextPosition): void {
    const state = this.getState();
    const block = state.document.blocks[blockIndex];
    if (block === undefined || block.type === "divider") {
      this.model.bumpRenderKey();
      return;
    }
    const previous = RichTextBlockFactory.textOf(block);
    if (previous === blockText || !this.#isEditable()) {
      this.model.bumpRenderKey();
      this.model.setSelection(RichTextPositionEngine.collapsed(caret), state.storedMarks);
      return;
    }
    let prefix = 0;
    const maxPrefix = Math.min(previous.length, blockText.length);
    while (prefix < maxPrefix && previous.charCodeAt(prefix) === blockText.charCodeAt(prefix)) {
      prefix += 1;
    }
    let suffix = 0;
    const maxSuffix = Math.min(previous.length, blockText.length) - prefix;
    while (
      suffix < maxSuffix &&
      previous.charCodeAt(previous.length - 1 - suffix) ===
        blockText.charCodeAt(blockText.length - 1 - suffix)
    ) {
      suffix += 1;
    }
    const removedEnd = previous.length - suffix;
    const inserted = blockText.slice(prefix, blockText.length - suffix);
    const format =
      state.storedMarks === null
        ? RichTextInlineEngine.typingFormatAt(block.spans, prefix)
        : { marks: state.storedMarks };
    const spans = RichTextInlineEngine.insertText(
      RichTextInlineEngine.remove(block.spans, prefix, removedEnd),
      prefix,
      inserted,
      block.type === "code" ? { marks: [] } : format,
    );
    const document = RichTextEditEngine.replaceBlocks(state.document, blockIndex, 1, [
      RichTextBlockFactory.update(block, { spans }),
    ]);
    const committed = this.#commit(
      { document, selection: RichTextPositionEngine.collapsed(caret) },
      {
        kind: removedEnd > prefix && inserted.length === 0 ? "delete" : "insert",
        bumpRenderKey: true,
      },
    );
    if (!committed) {
      this.model.bumpRenderKey();
      return;
    }
    if (
      removedEnd === prefix &&
      inserted.length > 0 &&
      RichTextTextBoundary.nextGraphemeOffset(inserted, 0) === inserted.length &&
      caret.block === blockIndex &&
      caret.offset === prefix + inserted.length
    ) {
      this.#applyInputRules(inserted);
    }
  }

  // ---------------------------------------------------------------------------------------
  // Commands (both modes)
  // ---------------------------------------------------------------------------------------

  execute(command: RichTextCommand): boolean {
    if (command.type === "undo") {
      return this.undo();
    }
    if (command.type === "redo") {
      return this.redo();
    }
    if (command.type === "selectAll") {
      this.selectAll();
      return true;
    }
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    if (state.mode === "source") {
      return this.#executeSource(command, state.source, state.sourceSelection);
    }
    return this.#applyOutcome(
      this.#resolveCommand(state, state.document, state.selection, command),
    );
  }

  /** Removes the typed `/query` trigger and runs the chosen command as a single undo step. */
  executeSlashCommand(command: RichTextCommand): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    const query = state.slashQuery;
    if (query === null) {
      return this.execute(command);
    }
    if (state.mode === "source") {
      const caret = state.sourceSelection.start;
      const start = caret - query.length - 1;
      const source = `${state.source.slice(0, start)}${state.source.slice(caret)}`;
      return this.#executeSource(command, source, { start, end: start }, state.source);
    }
    const caret = state.selection.focus;
    const deleted = RichTextEditEngine.deleteRange(state.document, {
      start: { block: caret.block, offset: caret.offset - query.length - 1 },
      end: caret,
    });
    const selection = RichTextPositionEngine.collapsed(deleted.position);
    const outcome = this.#resolveCommand(state, deleted.document, selection, command);
    switch (outcome.kind) {
      case "edit": {
        return this.#commit(outcome.result, {
          kind: "other",
          breaksGroup: true,
          storedMarks: outcome.storedMarks,
        });
      }
      case "storedMarks": {
        return this.#commit(
          { document: deleted.document, selection },
          { kind: "other", breaksGroup: true, storedMarks: outcome.marks },
        );
      }
      case "none": {
        return this.#commit(
          { document: deleted.document, selection },
          { kind: "other", breaksGroup: true },
        );
      }
    }
  }

  #applyOutcome(outcome: RichTextCommandOutcome): boolean {
    switch (outcome.kind) {
      case "edit": {
        return this.#commit(outcome.result, {
          kind: "other",
          breaksGroup: true,
          storedMarks: outcome.storedMarks,
        });
      }
      case "storedMarks": {
        const state = this.getState();
        this.model.setSelection(state.selection, outcome.marks);
        return true;
      }
      case "none": {
        return false;
      }
    }
  }

  static #edit(result: RichTextEditResult | null): RichTextCommandOutcome {
    return result === null ? { kind: "none" } : { kind: "edit", result };
  }

  #resolveCommand(
    state: Readonly<RichTextEngineState>,
    document: RichTextDocument,
    selection: RichTextSelection,
    command: RichTextCommand,
  ): RichTextCommandOutcome {
    switch (command.type) {
      case "toggleMark": {
        if (RichTextPositionEngine.isCollapsed(selection)) {
          const formatting = RichTextFormatEngine.formattingState(
            document,
            selection,
            state.storedMarks,
          );
          if (formatting.inCodeBlock) {
            return { kind: "none" };
          }
          const active = formatting.marks.includes(command.mark);
          const marks = active
            ? formatting.marks.filter((mark) => mark !== command.mark)
            : [...formatting.marks, command.mark];
          return { kind: "storedMarks", marks: RichTextInlineEngine.normalizeMarks(marks) };
        }
        return RichTextEngineController.#edit(
          RichTextFormatEngine.toggleMark(document, selection, command.mark),
        );
      }
      case "toggleBlockType": {
        return RichTextEngineController.#edit(
          RichTextFormatEngine.toggleBlockType(document, selection, command.blockType),
        );
      }
      case "setBlockType": {
        return RichTextEngineController.#edit(
          RichTextFormatEngine.setBlockType(document, selection, command.blockType),
        );
      }
      case "indent": {
        return RichTextEngineController.#edit(RichTextFormatEngine.indent(document, selection));
      }
      case "outdent": {
        return RichTextEngineController.#edit(RichTextFormatEngine.outdent(document, selection));
      }
      case "setLink": {
        return this.#resolveLink(document, selection, command.href, command.text);
      }
      case "toggleTask": {
        const toggled = RichTextFormatEngine.toggleTask(document, command.block);
        return toggled === null
          ? { kind: "none" }
          : { kind: "edit", result: { document: toggled, selection } };
      }
      case "insertDivider": {
        return RichTextEngineController.#edit(
          RichTextEditEngine.insertDivider(document, selection),
        );
      }
      case "insertText": {
        return RichTextEngineController.#edit(
          RichTextEditEngine.insertText(document, selection, command.text),
        );
      }
      case "clearFormatting": {
        if (RichTextPositionEngine.isCollapsed(selection)) {
          return { kind: "storedMarks", marks: [] };
        }
        return RichTextEngineController.#edit(
          RichTextFormatEngine.clearFormatting(document, selection),
        );
      }
      case "undo":
      case "redo":
      case "selectAll": {
        return { kind: "none" };
      }
    }
  }

  #resolveLink(
    document: RichTextDocument,
    selection: RichTextSelection,
    href: string | null,
    text: string | undefined,
  ): RichTextCommandOutcome {
    if (href === null) {
      const removed = RichTextFormatEngine.setLink(document, selection, undefined);
      return removed === null ? { kind: "none" } : { kind: "edit", result: removed };
    }
    const safeHref = RichTextLinkSanitizer.normalizeUserInput(href);
    if (safeHref === undefined) {
      return { kind: "none" };
    }
    const range = RichTextPositionEngine.toRange(selection);
    const block = document.blocks[range.start.block];
    const insideLink =
      block !== undefined &&
      RichTextInlineEngine.linkRangeAt(block.spans, range.start.offset) !== undefined;
    if (RichTextPositionEngine.isCollapsed(selection) && !insideLink) {
      const label = text !== undefined && text.trim().length > 0 ? text : href.trim();
      const typing =
        block === undefined
          ? { marks: [] }
          : RichTextInlineEngine.typingFormatAt(block.spans, range.start.offset);
      const inserted = RichTextEditEngine.insertText(document, selection, label, {
        marks: typing.marks.filter((mark) => mark !== "code"),
        link: safeHref,
      });
      return inserted === null ? { kind: "none" } : { kind: "edit", result: inserted };
    }
    const linked = RichTextFormatEngine.setLink(document, selection, safeHref);
    return linked === null ? { kind: "none" } : { kind: "edit", result: linked };
  }

  // ---------------------------------------------------------------------------------------
  // Undo and redo (both modes)
  // ---------------------------------------------------------------------------------------

  undo(): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    const entry = this.#history.undo(this.#entry(state));
    if (entry === null) {
      return false;
    }
    this.#restore(entry);
    return true;
  }

  redo(): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const state = this.getState();
    const entry = this.#history.redo(this.#entry(state));
    if (entry === null) {
      return false;
    }
    this.#restore(entry);
    return true;
  }

  #restore(entry: RichTextHistoryEntry): void {
    this.#pendingRuleRevert = null;
    const state = this.getState();
    if (state.mode === "source") {
      this.model.applySource(entry.source, entry.sourceSelection, entry.document, this.#flags());
    } else {
      this.model.applyDocument(entry.document, entry.selection, null, this.#flags());
    }
    this.#emitChange();
  }

  // ---------------------------------------------------------------------------------------
  // Source mode (React Native)
  // ---------------------------------------------------------------------------------------

  /** Adopts text typed into the native input, continuing lists on Enter. */
  setSource(nextSource: string, selection: RichTextSourceSelection): boolean {
    const state = this.getState();
    if (!this.#isEditable()) {
      return false;
    }
    if (nextSource === state.source) {
      this.setSourceSelection(selection);
      return true;
    }
    const continued = RichTextSourceEditor.continueBlock(state.source, nextSource, selection);
    const edit = continued ?? { source: nextSource, selection };
    return this.#commitSource(
      edit,
      nextSource.length >= state.source.length ? "insert" : "delete",
      continued !== null || /\s$/u.test(nextSource.slice(0, selection.end)),
    );
  }

  setSourceSelection(selection: RichTextSourceSelection): void {
    const state = this.getState();
    const start = Math.max(0, Math.min(state.source.length, selection.start));
    const end = Math.max(start, Math.min(state.source.length, selection.end));
    if (state.sourceSelection.start !== start || state.sourceSelection.end !== end) {
      this.#history.seal();
    }
    this.model.setSourceSelection({ start, end });
  }

  toggleTaskAtSource(offset: number): boolean {
    if (!this.#isEditable()) {
      return false;
    }
    const edit = RichTextSourceEditor.toggleTaskAt(this.getState().source, offset);
    return edit === null ? false : this.#commitSource(edit, "other", true);
  }

  #commitSource(
    edit: RichTextSourceEdit,
    kind: RichTextEditKind,
    breaksGroup: boolean,
    baseSource?: string,
  ): boolean {
    const state = this.getState();
    const maxLength = this.#maxLength;
    if (
      maxLength !== undefined &&
      edit.source.length > state.source.length &&
      RichTextTextBoundary.countCharacters(edit.source) > maxLength
    ) {
      return false;
    }
    const line = edit.source.slice(0, edit.selection.end).split("\n").length - 1;
    this.#history.record(
      baseSource === undefined ? this.#entry(state) : { ...this.#entry(state), source: baseSource },
      kind,
      RichTextEngineController.#now(),
      line,
      breaksGroup,
    );
    const length = edit.source.length;
    const selection = {
      start: Math.max(0, Math.min(length, edit.selection.start)),
      end: Math.max(0, Math.min(length, edit.selection.end)),
    };
    this.model.applySource(
      edit.source,
      selection,
      RichTextMarkdownParser.parse(edit.source),
      this.#flags(),
    );
    this.#emitChange();
    return true;
  }

  #executeSource(
    command: RichTextCommand,
    source: string,
    selection: RichTextSourceSelection,
    baseSource?: string,
  ): boolean {
    let edit: RichTextSourceEdit | null = null;
    switch (command.type) {
      case "toggleMark": {
        edit = RichTextSourceEditor.toggleMark(source, selection, command.mark);
        break;
      }
      case "toggleBlockType": {
        edit = RichTextSourceEditor.setLineType(source, selection, command.blockType, true);
        break;
      }
      case "setBlockType": {
        edit = RichTextSourceEditor.setLineType(source, selection, command.blockType, false);
        break;
      }
      case "indent": {
        edit = RichTextSourceEditor.indent(source, selection, 1);
        break;
      }
      case "outdent": {
        edit = RichTextSourceEditor.indent(source, selection, -1);
        break;
      }
      case "setLink": {
        const href =
          command.href === null
            ? undefined
            : RichTextLinkSanitizer.normalizeUserInput(command.href);
        edit =
          href === undefined
            ? null
            : RichTextSourceEditor.insertLink(source, selection, href, command.text);
        break;
      }
      case "toggleTask": {
        let offset = 0;
        for (const line of source.split("\n").slice(0, command.block)) {
          offset += line.length + 1;
        }
        edit = RichTextSourceEditor.toggleTaskAt(source, offset);
        break;
      }
      case "insertDivider": {
        edit = RichTextSourceEditor.insertDivider(source, selection);
        break;
      }
      case "insertText": {
        const next = `${source.slice(0, selection.start)}${command.text}${source.slice(selection.end)}`;
        const caret = selection.start + command.text.length;
        edit = { source: next, selection: { start: caret, end: caret } };
        break;
      }
      case "clearFormatting": {
        const selected = source.slice(selection.start, selection.end);
        const cleared = selected.replaceAll(/\*\*|~~|<\/?u>|[*`]/gu, "");
        edit = {
          source: `${source.slice(0, selection.start)}${cleared}${source.slice(selection.end)}`,
          selection: { start: selection.start, end: selection.start + cleared.length },
        };
        break;
      }
      case "undo":
      case "redo":
      case "selectAll": {
        edit = null;
        break;
      }
    }
    if (edit === null) {
      return false;
    }
    return this.#commitSource(edit, "other", true, baseSource);
  }
}
