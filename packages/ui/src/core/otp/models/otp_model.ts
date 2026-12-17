import { BaseModel } from "../../mvc/index.js";

import type { OtpChangeResult } from "../types/otp_change_result.js";
import type { OtpOptions } from "../types/otp_options.js";
import type { OtpState } from "../types/otp_state.js";

export class OtpModel extends BaseModel<OtpState> {
  readonly #length: number;
  readonly #alphanumeric: boolean;
  readonly #cells: string[];
  #activeIndex: number;

  constructor(options?: OtpOptions) {
    const rawLength = options?.length ?? 6;
    const length = Math.max(4, Math.min(8, Math.floor(rawLength)));
    const alphanumeric = options?.alphanumeric ?? false;
    const cells: string[] = Array.from({ length }, () => "");
    let activeIndex = 0;

    if (options?.initialValue !== undefined) {
      const rawInitial = options.initialValue;
      const sparsePattern = alphanumeric ? /^[a-zA-Z0-9 ]*$/ : /^[0-9 ]*$/;
      if (rawInitial.length <= length && sparsePattern.test(rawInitial)) {
        for (let i = 0; i < rawInitial.length; i += 1) {
          const ch = rawInitial[i];
          if (ch !== undefined && ch !== " ") {
            cells[i] = alphanumeric ? ch.toUpperCase() : ch;
          }
        }
        const firstEmpty = cells.indexOf("");
        activeIndex = firstEmpty === -1 ? length - 1 : firstEmpty;
      } else {
        const clean = OtpModel.#sanitizeValue(rawInitial, alphanumeric);
        for (let i = 0; i < Math.min(length, clean.length); i += 1) {
          const ch = clean[i];
          if (ch !== undefined) {
            cells[i] = ch;
          }
        }
        activeIndex = Math.min(length - 1, clean.length);
      }
    }

    super({
      cells: [...cells],
      value: OtpModel.#formatValue(cells),
      activeIndex,
      complete: cells.every((cell) => cell.length === 1),
    });
    this.#length = length;
    this.#alphanumeric = alphanumeric;
    this.#cells = cells;
    this.#activeIndex = activeIndex;
  }

  static #sanitizeValue(raw: string, alphanumeric: boolean): string {
    if (alphanumeric) {
      return raw.replaceAll(/[^a-zA-Z0-9]/g, "").toUpperCase();
    }
    return raw.replaceAll(/\D/g, "");
  }

  static #formatValue(cells: readonly string[]): string {
    let lastFilled = -1;
    for (let i = cells.length - 1; i >= 0; i -= 1) {
      const cell = cells[i];
      if (cell !== undefined && cell.length > 0) {
        lastFilled = i;
        break;
      }
    }
    if (lastFilled < 0) {
      return "";
    }
    let out = "";
    for (let i = 0; i <= lastFilled; i += 1) {
      const cell = cells[i];
      out += cell !== undefined && cell.length > 0 ? cell : " ";
    }
    return out;
  }

  getCells(): readonly string[] {
    return [...this.#cells];
  }

  getValue(): string {
    return OtpModel.#formatValue(this.#cells);
  }

  getActiveIndex(): number {
    return this.#activeIndex;
  }

  isComplete(): boolean {
    return this.#cells.every((cell) => cell.length === 1);
  }

  paste(rawText: string, startIndex?: number): OtpChangeResult {
    const clean = OtpModel.#sanitizeValue(rawText, this.#alphanumeric);
    const start = Math.max(0, Math.min(this.#length - 1, startIndex ?? 0));
    let cursor = start;
    for (const ch of clean) {
      if (cursor >= this.#length) {
        break;
      }
      this.#cells[cursor] = ch;
      cursor += 1;
    }
    this.#activeIndex = Math.min(this.#length - 1, cursor);
    return this.#commit();
  }

  setCell(index: number, rawInput: string): OtpChangeResult {
    const clampedIndex = Math.max(0, Math.min(this.#length - 1, index));
    const clean = OtpModel.#sanitizeValue(rawInput, this.#alphanumeric);
    if (clean.length === 0) {
      this.#cells[clampedIndex] = "";
      this.#activeIndex = clampedIndex;
      return this.#commit();
    }
    const existing = this.#cells[clampedIndex] ?? "";
    if (clean.length === 2 && existing.length === 1) {
      const first = clean[0] ?? "";
      const second = clean[1] ?? "";
      if (first === existing) {
        this.#cells[clampedIndex] = second;
        this.#activeIndex = Math.min(this.#length - 1, clampedIndex + 1);
        return this.#commit();
      }
      if (second === existing) {
        this.#cells[clampedIndex] = first;
        this.#activeIndex = Math.min(this.#length - 1, clampedIndex + 1);
        return this.#commit();
      }
    }
    if (clean.length > 1) {
      return this.paste(clean, clampedIndex);
    }
    this.#cells[clampedIndex] = clean;
    this.#activeIndex = Math.min(this.#length - 1, clampedIndex + 1);
    return this.#commit();
  }

  backspace(index: number): OtpChangeResult {
    const clampedIndex = Math.max(0, Math.min(this.#length - 1, index));
    const current = this.#cells[clampedIndex];
    if (current !== undefined && current.length > 0) {
      this.#cells[clampedIndex] = "";
      this.#activeIndex = clampedIndex;
      return this.#commit();
    }
    if (clampedIndex > 0) {
      this.#cells[clampedIndex - 1] = "";
      this.#activeIndex = clampedIndex - 1;
    }
    return this.#commit();
  }

  clear(): void {
    for (let i = 0; i < this.#length; i += 1) {
      this.#cells[i] = "";
    }
    this.#activeIndex = 0;
    this.#commit();
  }

  #commit(): OtpChangeResult {
    const value = this.getValue();
    this.setState({
      cells: [...this.#cells],
      value,
      activeIndex: this.#activeIndex,
      complete: this.isComplete(),
    });
    return { value, activeIndex: this.#activeIndex };
  }
}
