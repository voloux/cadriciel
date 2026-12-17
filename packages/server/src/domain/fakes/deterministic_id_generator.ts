import type { IdGeneratorPort } from "../types/id_generator_port.js";

export class DeterministicIdGenerator implements IdGeneratorPort {
  readonly #prefixHex: string;
  #counter = 0;

  constructor(prefixHex = "01947100") {
    this.#prefixHex = prefixHex.padEnd(8, "0").slice(0, 8);
  }

  nextId(): string {
    this.#counter += 1;
    const seq = this.#counter.toString(16).padStart(12, "0");
    return `${this.#prefixHex}-0000-7000-8000-${seq}`;
  }

  reset(): void {
    this.#counter = 0;
  }
}
