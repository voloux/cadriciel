import { BaseModel } from "../../mvc/index.js";

import type { DisclosureOptions } from "../types/disclosure_options.js";
import type { DisclosureState } from "../types/disclosure_state.js";

export class DisclosureModel extends BaseModel<DisclosureState> {
  readonly #mode: "single" | "multiple" | "stack";
  readonly #collapsible: boolean;
  readonly #recessionFactor: number;

  constructor(options?: DisclosureOptions) {
    const mode = options?.mode ?? "single";
    const collapsible = options?.collapsible ?? true;
    const recessionFactor = options?.recessionFactor ?? 0.96;

    const initialOpenIds: string[] = [];
    if (options?.initialOpenIds !== undefined) {
      if (mode === "single") {
        const first = options.initialOpenIds[0];
        if (first !== undefined) {
          initialOpenIds.push(first);
        }
      } else {
        const seen = new Set<string>();
        for (const id of options.initialOpenIds) {
          if (!seen.has(id)) {
            seen.add(id);
            initialOpenIds.push(id);
          }
        }
      }
    }

    super({ openIds: initialOpenIds, mode, collapsible, recessionFactor });
    this.#mode = mode;
    this.#collapsible = collapsible;
    this.#recessionFactor = recessionFactor;
  }

  getOpenIds(): readonly string[] {
    return [...this.getState().openIds];
  }

  isOpen(id: string): boolean {
    return this.getState().openIds.includes(id);
  }

  open(id: string): readonly string[] {
    const current = this.getState().openIds;
    if (this.#mode === "single") {
      return this.#commitOpenIds([id]);
    }
    if (current.includes(id)) {
      if (this.#mode === "stack") {
        return this.#commitOpenIds([...current.filter((entry) => entry !== id), id]);
      }
      return [...current];
    }
    return this.#commitOpenIds([...current, id]);
  }

  close(id: string): readonly string[] {
    const current = this.getState().openIds;
    if (!current.includes(id)) {
      return [...current];
    }
    if (!this.#collapsible && current.length <= 1) {
      return [...current];
    }
    return this.#commitOpenIds(current.filter((entry) => entry !== id));
  }

  toggle(id: string): readonly string[] {
    if (this.isOpen(id)) {
      return this.close(id);
    }
    return this.open(id);
  }

  closeAll(): readonly string[] {
    const current = this.getState().openIds;
    if (!this.#collapsible && current.length > 0) {
      const first = current[0];
      return this.#commitOpenIds(first !== undefined ? [first] : []);
    }
    return this.#commitOpenIds([]);
  }

  getDepth(id: string): number {
    const current = this.getState().openIds;
    const index = current.indexOf(id);
    if (index === -1) {
      return -1;
    }
    return current.length - 1 - index;
  }

  getRecessionScale(id: string): number {
    const depth = this.getDepth(id);
    if (depth <= 0) {
      return 1;
    }
    return this.#recessionFactor ** depth;
  }

  #commitOpenIds(nextOpenIds: readonly string[]): readonly string[] {
    this.setState({
      openIds: nextOpenIds,
      mode: this.#mode,
      collapsible: this.#collapsible,
      recessionFactor: this.#recessionFactor,
    });
    return [...nextOpenIds];
  }
}
