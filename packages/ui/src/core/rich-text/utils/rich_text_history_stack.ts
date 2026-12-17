import type { RichTextEditKind } from "../types/rich_text_edit_kind.js";
import type { RichTextHistoryEntry } from "../types/rich_text_history_entry.js";

/**
 * A bounded undo/redo stack that coalesces bursts of typing (or deleting) into a single step,
 * breaking the group after a pause, on a word boundary, or when the edit kind changes, the way
 * native text fields and document editors behave.
 */
export class RichTextHistoryStack {
  static readonly COALESCE_WINDOW_MS = 1000;
  static readonly MAX_ENTRIES = 300;

  readonly #undoStack: RichTextHistoryEntry[] = [];
  readonly #redoStack: RichTextHistoryEntry[] = [];
  #lastKind: RichTextEditKind = "other";
  #lastTime = 0;
  #lastBlock = -1;

  /** Records the state from _before_ an edit so it can be restored by undo. */
  record(
    previous: RichTextHistoryEntry,
    kind: RichTextEditKind,
    now: number,
    block: number,
    breaksGroup = false,
  ): void {
    const coalesce =
      kind !== "other" &&
      kind === this.#lastKind &&
      !breaksGroup &&
      block === this.#lastBlock &&
      now - this.#lastTime < RichTextHistoryStack.COALESCE_WINDOW_MS &&
      this.#undoStack.length > 0;
    if (!coalesce) {
      this.#undoStack.push(previous);
      if (this.#undoStack.length > RichTextHistoryStack.MAX_ENTRIES) {
        this.#undoStack.shift();
      }
    }
    this.#redoStack.length = 0;
    this.#lastKind = kind;
    this.#lastTime = now;
    this.#lastBlock = block;
  }

  /** Ends the current typing group so the next edit starts a new undo step. */
  seal(): void {
    this.#lastKind = "other";
  }

  undo(current: RichTextHistoryEntry): RichTextHistoryEntry | null {
    const previous = this.#undoStack.pop();
    if (previous === undefined) {
      return null;
    }
    this.#redoStack.push(current);
    this.seal();
    return previous;
  }

  redo(current: RichTextHistoryEntry): RichTextHistoryEntry | null {
    const next = this.#redoStack.pop();
    if (next === undefined) {
      return null;
    }
    this.#undoStack.push(current);
    this.seal();
    return next;
  }

  canUndo(): boolean {
    return this.#undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.#redoStack.length > 0;
  }

  clear(): void {
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
    this.seal();
  }
}
