import { BaseModel } from "../../mvc/index.js";

import type { UndoRedoOptions } from "../types/undo_redo_options.js";
import type { UndoRedoState } from "../types/undo_redo_state.js";

export class UndoRedoModel<T> extends BaseModel<UndoRedoState<T>> {
  readonly #maxDepth: number;
  #past: Array<{ readonly value: T }> = [];
  #present: T;
  #future: Array<{ readonly value: T }> = [];

  constructor(options: UndoRedoOptions<T>) {
    super({
      present: options.initial,
      canUndo: false,
      canRedo: false,
      pastLength: 0,
      futureLength: 0,
    });
    this.#maxDepth = Math.max(1, Math.floor(options.maxDepth ?? 100));
    this.#present = options.initial;
  }

  getPresent(): T {
    return this.#present;
  }

  canUndo(): boolean {
    return this.#past.length > 0;
  }

  canRedo(): boolean {
    return this.#future.length > 0;
  }

  push(next: T): T {
    this.#past = [...this.#past, { value: this.#present }];
    if (this.#past.length > this.#maxDepth) {
      this.#past = this.#past.slice(this.#past.length - this.#maxDepth);
    }
    this.#present = next;
    this.#future = [];
    this.#commit();
    return this.#present;
  }

  undo(): T {
    if (this.#past.length === 0) {
      return this.#present;
    }
    const previous = this.#past.at(-1);
    if (previous === undefined) {
      return this.#present;
    }
    this.#past = this.#past.slice(0, -1);
    this.#future = [{ value: this.#present }, ...this.#future];
    this.#present = previous.value;
    this.#commit();
    return this.#present;
  }

  redo(): T {
    if (this.#future.length === 0) {
      return this.#present;
    }
    const next = this.#future[0];
    if (next === undefined) {
      return this.#present;
    }
    this.#future = this.#future.slice(1);
    this.#past = [...this.#past, { value: this.#present }];
    this.#present = next.value;
    this.#commit();
    return this.#present;
  }

  clear(nextPresent?: T): void {
    this.#past = [];
    this.#future = [];
    if (nextPresent !== undefined) {
      this.#present = nextPresent;
    }
    this.#commit();
  }

  #commit(): void {
    this.setState({
      present: this.#present,
      canUndo: this.#past.length > 0,
      canRedo: this.#future.length > 0,
      pastLength: this.#past.length,
      futureLength: this.#future.length,
    });
  }
}
