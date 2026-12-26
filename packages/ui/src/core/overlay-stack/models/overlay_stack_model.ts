import { BaseModel } from "../../mvc/models/base_model.js";

import type { OverlayStackRecord } from "../types/overlay_stack_record.js";

export class OverlayStackModel extends BaseModel<{ readonly count: number }> {
  static readonly #records: OverlayStackRecord[] = [];
  static readonly #handledEscapeEvents = new WeakSet<object>();
  static readonly #handledOutsideEvents = new WeakSet<object>();
  static #nextOrder = 1;

  constructor() {
    super({ count: OverlayStackModel.#records.length });
  }

  static register(entry: Omit<OverlayStackRecord, "id" | "order">): symbol {
    const id = Symbol("voloux-overlay");
    OverlayStackModel.#records.push({ ...entry, id, order: OverlayStackModel.#nextOrder++ });
    return id;
  }

  static update(id: symbol, patch: Partial<Omit<OverlayStackRecord, "id" | "order">>): void {
    const index = OverlayStackModel.#records.findIndex((entry) => entry.id === id);
    if (index === -1) {
      return;
    }
    const existing = OverlayStackModel.#records[index];
    if (existing !== undefined) {
      OverlayStackModel.#records[index] = { ...existing, ...patch };
    }
  }

  static unregister(id: symbol): void {
    const index = OverlayStackModel.#records.findIndex((entry) => entry.id === id);
    if (index !== -1) {
      OverlayStackModel.#records.splice(index, 1);
    }
  }

  static getTopmost(): OverlayStackRecord | undefined {
    let top: OverlayStackRecord | undefined;
    for (const entry of OverlayStackModel.#records) {
      if (top === undefined || OverlayStackModel.#isAbove(entry, top)) {
        top = entry;
      }
    }
    return top;
  }

  static getTopmostDepth(): number {
    return OverlayStackModel.getTopmost()?.depth ?? 0;
  }

  static getTopmostModalDepth(): number {
    let maxDepth = 0;
    for (const entry of OverlayStackModel.#records) {
      if (entry.isModal && entry.depth > maxDepth) {
        maxDepth = entry.depth;
      }
    }
    return maxDepth;
  }

  static isTopmost(id: symbol | null): boolean {
    if (id === null) {
      return false;
    }
    return OverlayStackModel.getTopmost()?.id === id;
  }

  static isDescendantOf(childId: symbol, ancestorId: symbol): boolean {
    let current = OverlayStackModel.#records.find((entry) => entry.id === childId);
    let hops = 0;
    while (current !== undefined && current.parentId !== null && hops < 32) {
      if (current.parentId === ancestorId) {
        return true;
      }
      const nextParent = current.parentId;
      current = OverlayStackModel.#records.find((entry) => entry.id === nextParent);
      hops += 1;
    }
    return false;
  }

  static isEventInsideOverlayOrDescendants(id: symbol, eventPath: readonly unknown[]): boolean {
    for (const entry of OverlayStackModel.#records) {
      if (entry.id !== id && !OverlayStackModel.isDescendantOf(entry.id, id)) {
        continue;
      }
      if (entry.containsNode !== undefined) {
        for (const node of eventPath) {
          if (entry.containsNode(node)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  /** Whether the event belongs to an overlay that lies above this one, such as a popover in it. */
  static isEventInsideOverlayAbove(id: symbol, eventPath: readonly unknown[]): boolean {
    const own = OverlayStackModel.#records.find((entry) => entry.id === id);
    return (
      own !== undefined &&
      OverlayStackModel.#records.some(
        (entry) =>
          OverlayStackModel.#isAbove(entry, own) &&
          eventPath.some((node) => entry.containsNode?.(node) === true),
      )
    );
  }

  static markEscapeHandled(event: object): boolean {
    if (OverlayStackModel.#handledEscapeEvents.has(event)) {
      return false;
    }
    OverlayStackModel.#handledEscapeEvents.add(event);
    return true;
  }

  static markOutsideHandled(event: object): boolean {
    if (OverlayStackModel.#handledOutsideEvents.has(event)) {
      return false;
    }
    OverlayStackModel.#handledOutsideEvents.add(event);
    return true;
  }

  static #isAbove(entry: OverlayStackRecord, other: OverlayStackRecord): boolean {
    return entry.depth === other.depth ? entry.order > other.order : entry.depth > other.depth;
  }

  static getActiveCount(): number {
    return OverlayStackModel.#records.length;
  }

  static clearForTests(): void {
    OverlayStackModel.#records.length = 0;
    OverlayStackModel.#nextOrder = 1;
  }
}
