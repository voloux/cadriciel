import { BaseController } from "../../mvc/index.js";
import { UndoRedoModel } from "../models/undo_redo_model.js";

import type { UndoRedoOptions } from "../types/undo_redo_options.js";
import type { UndoRedoState } from "../types/undo_redo_state.js";

export class UndoRedoController<T> extends BaseController<UndoRedoState<T>, UndoRedoModel<T>> {
  constructor(modelOrOptions: UndoRedoModel<T> | UndoRedoOptions<T>) {
    super("initial" in modelOrOptions ? new UndoRedoModel(modelOrOptions) : modelOrOptions);
  }

  getPresent(): T {
    return this.model.getPresent();
  }

  canUndo(): boolean {
    return this.model.canUndo();
  }

  canRedo(): boolean {
    return this.model.canRedo();
  }

  push(next: T): T {
    return this.model.push(next);
  }

  undo(): T {
    return this.model.undo();
  }

  redo(): T {
    return this.model.redo();
  }

  clear(nextPresent?: T): void {
    this.model.clear(nextPresent);
  }
}
