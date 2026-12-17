import type { ClockPort } from "../types/clock_port.js";
import type { IdGeneratorPort } from "../types/id_generator_port.js";

export class UuidV7IdGenerator implements IdGeneratorPort {
  readonly #clock: ClockPort;
  #lastTimestampMs = -1;
  #sequence = 0;

  constructor(clock: ClockPort) {
    this.#clock = clock;
  }

  nextId(): string {
    const now = Math.max(0, Math.floor(this.#clock.nowMs()));
    let timestamp = now;
    if (timestamp <= this.#lastTimestampMs) {
      this.#sequence += 1;
      if (this.#sequence >= 4096) {
        timestamp = this.#lastTimestampMs + 1;
        this.#sequence = 0;
      } else {
        timestamp = this.#lastTimestampMs;
      }
    } else {
      this.#sequence = 0;
    }
    this.#lastTimestampMs = timestamp;

    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);

    let remaining = timestamp;
    for (let index = 5; index >= 0; index -= 1) {
      bytes[index] = remaining % 256;
      remaining = Math.floor(remaining / 256);
    }

    const versionAndHighSeq = 0x70 + Math.floor(this.#sequence / 256);
    bytes[6] = versionAndHighSeq;
    bytes[7] = this.#sequence % 256;
    const rawVariantByte = bytes[8] ?? 0;
    bytes[8] = 0x80 + (rawVariantByte % 64);

    const hex: string[] = [];
    for (const byte of bytes) {
      hex.push(byte.toString(16).padStart(2, "0"));
    }
    const joined = hex.join("");
    return `${joined.slice(0, 8)}-${joined.slice(8, 12)}-${joined.slice(12, 16)}-${joined.slice(16, 20)}-${joined.slice(20, 32)}`;
  }
}
