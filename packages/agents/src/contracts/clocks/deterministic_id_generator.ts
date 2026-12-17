import type { IdGeneratorPort } from "../types/id_generator_port.js";

export class DeterministicIdGenerator implements IdGeneratorPort {
  #counter = 0;

  nextId(prefix = "id"): string {
    this.#counter += 1;
    return `${prefix}_${String(this.#counter).padStart(6, "0")}`;
  }
}
