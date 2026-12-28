import { TypeaheadController } from "@voloux/ui/core";

/** Finds the option of a closed or open list whose label starts with the characters typed in a row. */
export class OptionTypeaheadController {
  #typeahead: TypeaheadController | null = null;
  #labelsKey = "";

  /** Whether a key types a character, instead of being a shortcut or a key like `Enter`. */
  static isCharacter(event: {
    readonly key: string;
    readonly ctrlKey?: boolean | undefined;
    readonly metaKey?: boolean | undefined;
    readonly altKey?: boolean | undefined;
  }): boolean {
    return (
      event.key.length === 1 &&
      event.ctrlKey !== true &&
      event.metaKey !== true &&
      event.altKey !== true
    );
  }

  /** Whether the text goes on with the next character. Space is a part of it then ("New York"). */
  isTyping(): boolean {
    return this.#typeahead?.isTyping(Date.now()) === true;
  }

  /** The position of the matching label, or -1. */
  findMatch(labels: readonly string[], character: string): number {
    const labelsKey = labels.join("\0");
    if (this.#typeahead === null || this.#labelsKey !== labelsKey) {
      this.#labelsKey = labelsKey;
      this.#typeahead = new TypeaheadController({ items: labels });
    }
    return this.#typeahead.pushChar(character, Date.now());
  }

  reset(): void {
    this.#typeahead = null;
  }
}
