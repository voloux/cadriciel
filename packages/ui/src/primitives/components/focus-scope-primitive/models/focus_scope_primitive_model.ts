import { BaseModel } from "@voloux/ui/core";

import type { FocusScopePrimitiveState } from "../types/focus_scope_primitive_state.js";
import type { OverlayStackEntry } from "../types/overlay_stack_entry.js";

export class FocusScopePrimitiveModel extends BaseModel<FocusScopePrimitiveState> {
  static readonly FOCUSABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    'input:not([disabled]):not([type="hidden"])',
    "select:not([disabled])",
    "textarea:not([disabled])",
    "summary",
    "audio[controls]",
    "video[controls]",
    '[contenteditable]:not([contenteditable="false"])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(", ");

  static readonly #activeEscapeStack: OverlayStackEntry[] = [];
  static readonly #activeTrappedStack: OverlayStackEntry[] = [];
  static readonly #handledEscapeEvents = new WeakSet<object>();
  static #nextOverlayOrder = 0;

  constructor(initial?: Partial<FocusScopePrimitiveState>) {
    super({
      depth: initial?.depth ?? 0,
      trapped: initial?.trapped ?? false,
      windowFocused: initial?.windowFocused ?? true,
    });
  }

  static registerEscape(depth: number): symbol {
    const id = Symbol("vx-focus-scope-escape");
    FocusScopePrimitiveModel.#nextOverlayOrder += 1;
    FocusScopePrimitiveModel.#activeEscapeStack.push({
      id,
      depth,
      order: FocusScopePrimitiveModel.#nextOverlayOrder,
    });
    return id;
  }

  static unregisterEscape(id: symbol): void {
    FocusScopePrimitiveModel.#removeFromStack(FocusScopePrimitiveModel.#activeEscapeStack, id);
  }

  static isTopEscape(id: symbol | null): boolean {
    return FocusScopePrimitiveModel.#isTopOfStack(FocusScopePrimitiveModel.#activeEscapeStack, id);
  }

  static registerTrapped(depth: number): symbol {
    const id = Symbol("vx-focus-scope-trapped");
    FocusScopePrimitiveModel.#nextOverlayOrder += 1;
    FocusScopePrimitiveModel.#activeTrappedStack.push({
      id,
      depth,
      order: FocusScopePrimitiveModel.#nextOverlayOrder,
    });
    return id;
  }

  static unregisterTrapped(id: symbol): void {
    FocusScopePrimitiveModel.#removeFromStack(FocusScopePrimitiveModel.#activeTrappedStack, id);
  }

  static isTopTrapped(id: symbol | null): boolean {
    return FocusScopePrimitiveModel.#isTopOfStack(FocusScopePrimitiveModel.#activeTrappedStack, id);
  }

  static markEscapeHandled(event: object): boolean {
    if (FocusScopePrimitiveModel.#handledEscapeEvents.has(event)) {
      return false;
    }
    FocusScopePrimitiveModel.#handledEscapeEvents.add(event);
    return true;
  }

  static isTabbableAttribute(tabindexAttribute: string | null): boolean {
    if (tabindexAttribute === null) {
      return true;
    }
    const parsed = Number.parseInt(tabindexAttribute, 10);
    return Number.isNaN(parsed) || parsed >= 0;
  }

  static #isTopOfStack(stack: readonly OverlayStackEntry[], id: symbol | null): boolean {
    if (id === null || stack.length === 0) {
      return false;
    }
    let top = stack[0];
    if (top === undefined) {
      return false;
    }
    for (let i = 1; i < stack.length; i += 1) {
      const entry = stack[i];
      if (
        entry !== undefined &&
        (entry.depth > top.depth || (entry.depth === top.depth && entry.order > top.order))
      ) {
        top = entry;
      }
    }
    return top.id === id;
  }

  static #removeFromStack(stack: OverlayStackEntry[], id: symbol): void {
    const idx = stack.findIndex((entry) => entry.id === id);
    if (idx !== -1) {
      stack.splice(idx, 1);
    }
  }

  setWindowFocused(windowFocused: boolean): void {
    this.updateState((prev) =>
      prev.windowFocused === windowFocused ? prev : { ...prev, windowFocused },
    );
  }

  syncScope(depth: number, trapped: boolean): void {
    this.syncStateSilent((prev) =>
      prev.depth === depth && prev.trapped === trapped ? prev : { ...prev, depth, trapped },
    );
  }
}
