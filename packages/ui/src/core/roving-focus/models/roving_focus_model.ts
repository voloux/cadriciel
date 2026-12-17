import { BaseModel } from "../../mvc/index.js";

import type { RovingFocusKey } from "../types/roving_focus_key.js";
import type { RovingFocusOptions } from "../types/roving_focus_options.js";
import type { RovingFocusState } from "../types/roving_focus_state.js";

export class RovingFocusModel extends BaseModel<RovingFocusState> {
  readonly #orientation: "horizontal" | "vertical" | "grid";
  readonly #direction: "ltr" | "rtl";
  readonly #columns: number;
  readonly #wrap: boolean;
  readonly #pageSize: number;
  #count: number;
  #disabled: Set<number>;
  #activeIndex: number;

  constructor(options: RovingFocusOptions) {
    const count = Math.max(0, options.count);
    const orientation = options.orientation ?? "horizontal";
    const direction = options.direction ?? "ltr";
    const columns = Math.max(1, options.columns ?? 1);
    const wrap = options.loop ?? options.wrap ?? true;
    const pageSize = Math.max(1, options.pageSize ?? 5);
    const disabled = new Set<number>(options.disabledIndices ?? []);

    let initialActive = -1;
    if (
      options.initialIndex !== undefined &&
      options.initialIndex >= 0 &&
      options.initialIndex < count &&
      !disabled.has(options.initialIndex)
    ) {
      initialActive = options.initialIndex;
    } else {
      for (let i = 0; i < count; i += 1) {
        if (!disabled.has(i)) {
          initialActive = i;
          break;
        }
      }
    }

    super({ activeIndex: initialActive, count, disabledIndices: [...disabled] });
    this.#count = count;
    this.#orientation = orientation;
    this.#direction = direction;
    this.#columns = columns;
    this.#wrap = wrap;
    this.#pageSize = pageSize;
    this.#disabled = disabled;
    this.#activeIndex = initialActive;
  }

  getActiveIndex(): number {
    return this.#activeIndex;
  }

  setActiveIndex(index: number): number {
    if (this.#isEnabled(index)) {
      this.#activeIndex = index;
      this.#commit();
    }
    return this.#activeIndex;
  }

  move(key: RovingFocusKey): number {
    if (this.#count === 0) {
      this.#activeIndex = -1;
      this.#commit();
      return this.#activeIndex;
    }
    const base = this.#activeIndex < 0 ? this.#findFirstEnabled() : this.#activeIndex;
    if (base < 0) {
      return -1;
    }

    switch (key) {
      case "Home": {
        this.#activeIndex = this.#findFirstEnabled();
        this.#commit();
        return this.#activeIndex;
      }
      case "End": {
        this.#activeIndex = this.#findLastEnabled();
        this.#commit();
        return this.#activeIndex;
      }
      case "PageUp": {
        const target = Math.max(0, base - this.#pageSize);
        const beyond = this.#scanEnabled(target, 0);
        this.#activeIndex = beyond >= 0 ? beyond : this.#scanEnabled(target, base);
        this.#commit();
        return this.#activeIndex;
      }
      case "PageDown": {
        const target = Math.min(this.#count - 1, base + this.#pageSize);
        const beyond = this.#scanEnabled(target, this.#count - 1);
        this.#activeIndex = beyond >= 0 ? beyond : this.#scanEnabled(target, base);
        this.#commit();
        return this.#activeIndex;
      }
      case "ArrowRight": {
        if (this.#orientation === "vertical") {
          return this.#activeIndex;
        }
        const delta = this.#direction === "rtl" ? -1 : 1;
        this.#activeIndex = this.#stepBy(base, delta);
        this.#commit();
        return this.#activeIndex;
      }
      case "ArrowLeft": {
        if (this.#orientation === "vertical") {
          return this.#activeIndex;
        }
        const delta = this.#direction === "rtl" ? 1 : -1;
        this.#activeIndex = this.#stepBy(base, delta);
        this.#commit();
        return this.#activeIndex;
      }
      case "ArrowDown": {
        if (this.#orientation === "horizontal") {
          return this.#activeIndex;
        }
        this.#activeIndex =
          this.#orientation === "grid" ? this.#stepWithinColumn(base, 1) : this.#stepBy(base, 1);
        this.#commit();
        return this.#activeIndex;
      }
      case "ArrowUp": {
        if (this.#orientation === "horizontal") {
          return this.#activeIndex;
        }
        this.#activeIndex =
          this.#orientation === "grid" ? this.#stepWithinColumn(base, -1) : this.#stepBy(base, -1);
        this.#commit();
        return this.#activeIndex;
      }
    }
  }

  setDisabledIndices(indices: readonly number[]): void {
    this.#disabled = new Set<number>(indices);
    if (!this.#isEnabled(this.#activeIndex)) {
      this.#activeIndex = this.#findFirstEnabled();
    }
    this.#commit();
  }

  setCount(nextCount: number): void {
    this.#count = Math.max(0, nextCount);
    if (!this.#isEnabled(this.#activeIndex)) {
      this.#activeIndex = this.#findFirstEnabled();
    }
    this.#commit();
  }

  #isEnabled(index: number): boolean {
    return index >= 0 && index < this.#count && !this.#disabled.has(index);
  }

  #findFirstEnabled(): number {
    for (let i = 0; i < this.#count; i += 1) {
      if (this.#isEnabled(i)) {
        return i;
      }
    }
    return -1;
  }

  #findLastEnabled(): number {
    for (let i = this.#count - 1; i >= 0; i -= 1) {
      if (this.#isEnabled(i)) {
        return i;
      }
    }
    return -1;
  }

  #stepBy(start: number, delta: number): number {
    if (this.#count === 0) {
      return -1;
    }
    let current = start;
    for (let attempts = 0; attempts < this.#count; attempts += 1) {
      let next = current + delta;
      if (next < 0 || next >= this.#count) {
        if (!this.#wrap) {
          return this.#isEnabled(start) ? start : this.#findFirstEnabled();
        }
        next = ((next % this.#count) + this.#count) % this.#count;
      }
      if (this.#isEnabled(next)) {
        return next;
      }
      current = next;
    }
    return this.#isEnabled(start) ? start : -1;
  }

  #scanEnabled(from: number, to: number): number {
    const direction = to >= from ? 1 : -1;
    for (let index = from; direction === 1 ? index <= to : index >= to; index += direction) {
      if (this.#isEnabled(index)) {
        return index;
      }
    }
    return -1;
  }

  #stepWithinColumn(start: number, direction: 1 | -1): number {
    const column = start % this.#columns;
    const rowCount = Math.ceil((this.#count - column) / this.#columns);
    if (rowCount <= 0) {
      return this.#isEnabled(start) ? start : -1;
    }
    let row = Math.floor(start / this.#columns);
    for (let attempts = 0; attempts < rowCount; attempts += 1) {
      let nextRow = row + direction;
      if (nextRow < 0 || nextRow >= rowCount) {
        if (!this.#wrap) {
          return this.#isEnabled(start) ? start : this.#findFirstEnabled();
        }
        nextRow = ((nextRow % rowCount) + rowCount) % rowCount;
      }
      const next = nextRow * this.#columns + column;
      if (this.#isEnabled(next)) {
        return next;
      }
      row = nextRow;
    }
    return this.#isEnabled(start) ? start : -1;
  }

  #commit(): void {
    this.setState({
      activeIndex: this.#activeIndex,
      count: this.#count,
      disabledIndices: [...this.#disabled],
    });
  }
}
