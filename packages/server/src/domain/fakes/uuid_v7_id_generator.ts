import { SystemClock } from "./system_clock.js";

import type { ClockPort } from "../types/clock_port.js";
import type { IdGeneratorPort } from "../types/id_generator_port.js";

export class UuidV7IdGenerator implements IdGeneratorPort {
  static readonly #maxTimestampMs = 281_474_976_710_655;
  static readonly #maxSequence = 4096;

  readonly #clock: ClockPort;
  readonly #randomCounterSeed: boolean;
  readonly #maxClockDriftMs: number | undefined;
  readonly #onClockRollback: "clamp" | "throw";
  readonly #getRandomValues: ((buf: Uint8Array) => Uint8Array) | undefined;
  #lastTimestampMs = -1;
  #sequence = 0;

  constructor(
    clock: ClockPort = new SystemClock(),
    options?: {
      readonly randomCounterSeed?: boolean | undefined;
      readonly maxClockDriftMs?: number | undefined;
      readonly onClockRollback?: "clamp" | "throw" | undefined;
      readonly getRandomValues?: ((buf: Uint8Array) => Uint8Array) | undefined;
    },
  ) {
    if (
      options?.maxClockDriftMs !== undefined &&
      (!Number.isFinite(options.maxClockDriftMs) || options.maxClockDriftMs < 0)
    ) {
      throw new RangeError(
        "UuidV7IdGenerator maxClockDriftMs must be a finite non-negative number.",
      );
    }
    this.#clock = clock;
    this.#randomCounterSeed = options?.randomCounterSeed ?? false;
    this.#maxClockDriftMs = options?.maxClockDriftMs;
    this.#onClockRollback = options?.onClockRollback ?? "clamp";
    this.#getRandomValues = options?.getRandomValues;
  }

  nextId(): string {
    const rawNow = this.#clock.nowMs();
    if (!Number.isFinite(rawNow) || rawNow < 0 || rawNow > UuidV7IdGenerator.#maxTimestampMs) {
      throw new RangeError(
        "UuidV7IdGenerator clock.nowMs() must return a finite timestamp between 0 and 0xffffffffffff.",
      );
    }
    const now = Math.floor(rawNow);

    if (now < this.#lastTimestampMs && this.#onClockRollback === "throw") {
      throw new RangeError(
        `UuidV7IdGenerator detected clock rollback of ${this.#lastTimestampMs - now}ms.`,
      );
    }

    const bytes = new Uint8Array(16);
    if (this.#getRandomValues === undefined) {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      this.#getRandomValues(bytes);
    }

    let timestamp = now;
    let nextSequence: number;
    if (now <= this.#lastTimestampMs) {
      nextSequence = this.#sequence + 1;
      if (nextSequence >= UuidV7IdGenerator.#maxSequence) {
        timestamp = this.#lastTimestampMs + 1;
        if (timestamp > UuidV7IdGenerator.#maxTimestampMs) {
          throw new RangeError("UuidV7IdGenerator timestamp overflow past 48-bit maximum.");
        }
        nextSequence = this.#randomCounterSeed ? UuidV7IdGenerator.#seedCounter(bytes) : 0;
      } else {
        timestamp = this.#lastTimestampMs;
      }
    } else {
      nextSequence = this.#randomCounterSeed ? UuidV7IdGenerator.#seedCounter(bytes) : 0;
    }

    if (this.#maxClockDriftMs !== undefined && timestamp - now > this.#maxClockDriftMs) {
      throw new RangeError(
        `UuidV7IdGenerator logical clock drift (${timestamp - now}ms) exceeded maxClockDriftMs (${this.#maxClockDriftMs}ms).`,
      );
    }

    this.#lastTimestampMs = timestamp;
    this.#sequence = nextSequence;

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

  static #seedCounter(bytes: Uint8Array): number {
    const highByte = bytes[6] ?? 0;
    const lowByte = bytes[7] ?? 0;
    return (highByte % 8) * 256 + lowByte;
  }
}
