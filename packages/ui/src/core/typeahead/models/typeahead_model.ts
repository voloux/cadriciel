import { BaseModel } from "../../mvc/index.js";

import type { TypeaheadOptions } from "../types/typeahead_options.js";
import type { TypeaheadState } from "../types/typeahead_state.js";

export class TypeaheadModel extends BaseModel<TypeaheadState> {
  readonly #timeoutMs: number;
  readonly #rawItems: readonly string[];
  readonly #normalizedItems: readonly string[];
  readonly #collator: Intl.Collator;
  #buffer = "";
  #lastTimestampMs = Number.NEGATIVE_INFINITY;
  #lastMatchIndex: number;

  constructor(options: TypeaheadOptions) {
    const initialMatchIndex = options.activeIndex ?? -1;
    super({
      buffer: "",
      lastMatchIndex: initialMatchIndex,
      lastTimestampMs: Number.NEGATIVE_INFINITY,
    });
    this.#timeoutMs = options.timeoutMs ?? 550;
    this.#collator = new Intl.Collator(options.locale, { sensitivity: "base", usage: "search" });
    this.#rawItems = options.items.map((item) => item.trim());
    this.#normalizedItems = this.#rawItems.map((item) => TypeaheadModel.#foldDiacritics(item));
    this.#lastMatchIndex = initialMatchIndex;
  }

  static #foldDiacritics(text: string): string {
    return text
      .normalize("NFD")
      .replaceAll(/\p{Diacritic}/gu, "")
      .toLowerCase();
  }

  pushChar(char: string, timestampMs: number): number {
    if (char.length === 0) {
      return this.#lastMatchIndex;
    }
    if (timestampMs - this.#lastTimestampMs > this.#timeoutMs) {
      this.#buffer = "";
    }
    this.#lastTimestampMs = timestampMs;
    this.#buffer += TypeaheadModel.#foldDiacritics(char);

    const total = this.#normalizedItems.length;
    if (total === 0) {
      this.#commit();
      return -1;
    }

    const start =
      this.#buffer.length === 1 && this.#lastMatchIndex >= 0
        ? (this.#lastMatchIndex + 1) % total
        : 0;

    for (let offset = 0; offset < total; offset += 1) {
      const index = (start + offset) % total;
      if (this.#matchesPrefix(index, this.#buffer)) {
        this.#lastMatchIndex = index;
        this.#commit();
        return index;
      }
    }

    const firstChar = this.#buffer.charAt(0);
    if (this.#buffer.length > 1 && this.#buffer === firstChar.repeat(this.#buffer.length)) {
      const cycleStart = this.#lastMatchIndex >= 0 ? (this.#lastMatchIndex + 1) % total : 0;
      for (let offset = 0; offset < total; offset += 1) {
        const index = (cycleStart + offset) % total;
        if (this.#matchesPrefix(index, firstChar)) {
          this.#lastMatchIndex = index;
          this.#commit();
          return index;
        }
      }
    }

    this.#commit();
    return -1;
  }

  /** Whether a character that is typed at this time is added to the ones before it. */
  isTyping(timestampMs: number): boolean {
    return this.#buffer.length > 0 && timestampMs - this.#lastTimestampMs <= this.#timeoutMs;
  }

  getBuffer(): string {
    return this.#buffer;
  }

  override reset(nextInitialState?: TypeaheadState): void {
    if (nextInitialState !== undefined) {
      this.#buffer = nextInitialState.buffer;
      this.#lastMatchIndex = nextInitialState.lastMatchIndex;
      this.#lastTimestampMs = nextInitialState.lastTimestampMs;
      super.reset(nextInitialState);
      return;
    }
    this.#buffer = "";
    this.#lastTimestampMs = Number.NEGATIVE_INFINITY;
    this.#commit();
  }

  #matchesPrefix(index: number, query: string): boolean {
    const folded = this.#normalizedItems[index];
    if (folded?.startsWith(query) === true) {
      return true;
    }
    const raw = this.#rawItems[index];
    if (raw === undefined || raw.length < query.length) {
      return false;
    }
    return this.#collator.compare(raw.slice(0, query.length), query) === 0;
  }

  #commit(): void {
    this.setState({
      buffer: this.#buffer,
      lastMatchIndex: this.#lastMatchIndex,
      lastTimestampMs: this.#lastTimestampMs,
    });
  }
}
