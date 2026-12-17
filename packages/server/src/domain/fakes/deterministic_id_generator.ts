import type { IdGeneratorPort } from "../types/id_generator_port.js";

export class DeterministicIdGenerator implements IdGeneratorPort {
  static readonly #maxCounter = 281_474_976_710_655;
  static readonly #hexPattern = /^[0-9a-fA-F]{1,8}$/;
  readonly #prefixHex: string;
  #counter = 0;

  constructor(prefixHex = "01947100") {
    if (!DeterministicIdGenerator.#hexPattern.test(prefixHex)) {
      throw new RangeError(
        "DeterministicIdGenerator prefixHex must be 1 to 8 hexadecimal characters.",
      );
    }
    this.#prefixHex = prefixHex.toLowerCase().padEnd(8, "0");
  }

  nextId(): string {
    if (this.#counter >= DeterministicIdGenerator.#maxCounter) {
      throw new RangeError("DeterministicIdGenerator counter overflow: exceeded 48-bit maximum.");
    }
    this.#counter += 1;
    const seq = this.#counter.toString(16).padStart(12, "0");
    return `${this.#prefixHex}-0000-7000-8000-${seq}`;
  }

  reset(): void {
    this.#counter = 0;
  }
}
