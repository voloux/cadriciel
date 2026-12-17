import type { CborDecodeOptions } from "../types/cbor_decode_options.js";
import type { CborEncodeOptions } from "../types/cbor_encode_options.js";

export class CborCodec {
  static readonly #defaultMaxDepth = 64;
  static readonly #defaultMaxBytes = 16_777_216;
  static readonly #defaultMaxContainerLength = 65_536;
  static readonly #maxSafeIntBig = BigInt(Number.MAX_SAFE_INTEGER);
  static readonly #maxSafeNegMagBig = BigInt(Number.MAX_SAFE_INTEGER) - 1n;
  static readonly #maxUint64Big = 18_446_744_073_709_551_615n;
  static readonly #textEncoder = new TextEncoder();
  static readonly #textDecoder = new TextDecoder("utf-8", { fatal: true });
  static readonly #forbiddenKeys = new Set(["__proto__", "constructor", "prototype"]);

  readonly #bytes: Uint8Array;
  readonly #view: DataView;
  readonly #maxDepth: number;
  readonly #maxBytes: number;
  readonly #maxContainerLength: number;
  readonly #allowTrailingBytes: boolean;
  readonly #allowBigInt: boolean;
  readonly #rejectDuplicateKeys: boolean;
  #offset = 0;

  constructor(bytes: Uint8Array, options?: CborDecodeOptions) {
    this.#maxDepth = CborCodec.#validateLimit(
      options?.maxDepth,
      CborCodec.#defaultMaxDepth,
      "maxDepth",
    );
    this.#maxBytes = CborCodec.#validateLimit(
      options?.maxBytes,
      CborCodec.#defaultMaxBytes,
      "maxBytes",
    );
    this.#maxContainerLength = CborCodec.#validateLimit(
      options?.maxContainerLength,
      CborCodec.#defaultMaxContainerLength,
      "maxContainerLength",
    );
    this.#allowTrailingBytes = options?.allowTrailingBytes ?? false;
    this.#allowBigInt = options?.allowBigInt ?? false;
    this.#rejectDuplicateKeys = options?.rejectDuplicateKeys ?? false;

    if (bytes.byteLength > this.#maxBytes) {
      throw new RangeError(
        `CBOR input size ${bytes.byteLength} exceeds maxBytes ${this.#maxBytes}.`,
      );
    }

    this.#bytes = bytes;
    this.#view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  static encode(value: unknown, options?: CborEncodeOptions): Uint8Array {
    const maxDepth = CborCodec.#validateLimit(
      options?.maxDepth,
      CborCodec.#defaultMaxDepth,
      "maxDepth",
    );
    const maxBytes = CborCodec.#validateLimit(
      options?.maxBytes,
      CborCodec.#defaultMaxBytes,
      "maxBytes",
    );
    const maxContainerLength = CborCodec.#validateLimit(
      options?.maxContainerLength,
      CborCodec.#defaultMaxContainerLength,
      "maxContainerLength",
    );

    const chunks: number[] = [];
    const ancestors = new Set<object>();
    CborCodec.#writeValue(value, chunks, 0, ancestors, { maxDepth, maxBytes, maxContainerLength });
    return new Uint8Array(chunks);
  }

  static decode(bytes: Uint8Array, options?: CborDecodeOptions): unknown {
    const codec = new CborCodec(bytes, options);
    const value = codec.#readValue(0);
    if (!codec.#allowTrailingBytes && codec.#offset !== bytes.byteLength) {
      throw new RangeError(
        `Unexpected trailing bytes in CBOR input (${bytes.byteLength - codec.#offset} trailing byte(s)).`,
      );
    }
    return value;
  }

  static #validateLimit(value: number | undefined, fallback: number, name: string): number {
    if (value === undefined) {
      return fallback;
    }
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`CBOR option "${name}" must be a non-negative safe integer.`);
    }
    return value;
  }

  static #pushByte(out: number[], byte: number, maxBytes: number): void {
    if (out.length + 1 > maxBytes) {
      throw new RangeError(`CBOR encoded output exceeds maxBytes ${maxBytes}.`);
    }
    out.push(byte);
  }

  static #pushBytes(out: number[], bytes: Uint8Array, maxBytes: number): void {
    if (bytes.length > maxBytes - out.length) {
      throw new RangeError(`CBOR encoded output exceeds maxBytes ${maxBytes}.`);
    }
    for (const byte of bytes) {
      out.push(byte);
    }
  }

  static #writeHeader(majorType: number, value: number, out: number[], maxBytes: number): void {
    const prefix = majorType * 32;
    if (value < 24) {
      CborCodec.#pushByte(out, prefix + value, maxBytes);
    } else if (value < 256) {
      if (out.length + 2 > maxBytes) {
        throw new RangeError(`CBOR encoded output exceeds maxBytes ${maxBytes}.`);
      }
      out.push(prefix + 24, value);
    } else if (value < 65_536) {
      if (out.length + 3 > maxBytes) {
        throw new RangeError(`CBOR encoded output exceeds maxBytes ${maxBytes}.`);
      }
      out.push(prefix + 25, Math.floor(value / 256), value % 256);
    } else if (value <= 4_294_967_295) {
      const buf = new ArrayBuffer(4);
      new DataView(buf).setUint32(0, value, false);
      CborCodec.#pushByte(out, prefix + 26, maxBytes);
      CborCodec.#pushBytes(out, new Uint8Array(buf), maxBytes);
    } else {
      CborCodec.#writeHeaderBigInt(majorType, BigInt(value), out, maxBytes);
    }
  }

  static #writeHeaderBigInt(
    majorType: number,
    value: bigint,
    out: number[],
    maxBytes: number,
  ): void {
    if (value <= 4_294_967_295n) {
      CborCodec.#writeHeader(majorType, Number(value), out, maxBytes);
      return;
    }
    const prefix = majorType * 32;
    const buf = new ArrayBuffer(8);
    new DataView(buf).setBigUint64(0, value, false);
    CborCodec.#pushByte(out, prefix + 27, maxBytes);
    CborCodec.#pushBytes(out, new Uint8Array(buf), maxBytes);
  }

  static #writeFloat64(value: number, out: number[], maxBytes: number): void {
    const buf = new ArrayBuffer(8);
    new DataView(buf).setFloat64(0, value, false);
    CborCodec.#pushByte(out, 251, maxBytes);
    CborCodec.#pushBytes(out, new Uint8Array(buf), maxBytes);
  }

  static #writeValue(
    value: unknown,
    out: number[],
    depth: number,
    ancestors: Set<object>,
    limits: {
      readonly maxDepth: number;
      readonly maxBytes: number;
      readonly maxContainerLength: number;
    },
  ): void {
    if (depth > limits.maxDepth) {
      throw new RangeError(`CBOR nesting depth exceeds maximum of ${limits.maxDepth}.`);
    }
    if (value === null) {
      CborCodec.#pushByte(out, 246, limits.maxBytes);
      return;
    }
    if (value === undefined) {
      CborCodec.#pushByte(out, 247, limits.maxBytes);
      return;
    }
    if (typeof value === "boolean") {
      CborCodec.#pushByte(out, value ? 245 : 244, limits.maxBytes);
      return;
    }
    if (typeof value === "number") {
      if (Object.is(value, -0)) {
        CborCodec.#writeFloat64(-0, out, limits.maxBytes);
      } else if (Number.isInteger(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER) {
        CborCodec.#writeHeader(0, value, out, limits.maxBytes);
      } else if (Number.isInteger(value) && value < 0 && value >= Number.MIN_SAFE_INTEGER) {
        CborCodec.#writeHeader(1, -1 - value, out, limits.maxBytes);
      } else {
        CborCodec.#writeFloat64(value, out, limits.maxBytes);
      }
      return;
    }
    if (typeof value === "bigint") {
      if (value >= 0n && value <= CborCodec.#maxUint64Big) {
        CborCodec.#writeHeaderBigInt(0, value, out, limits.maxBytes);
        return;
      }
      if (value < 0n && -1n - value <= CborCodec.#maxUint64Big) {
        CborCodec.#writeHeaderBigInt(1, -1n - value, out, limits.maxBytes);
        return;
      }
      throw new RangeError("BigInt value is outside 64-bit CBOR integer range.");
    }
    if (typeof value === "string") {
      const encoded = CborCodec.#textEncoder.encode(value);
      CborCodec.#writeHeader(3, encoded.length, out, limits.maxBytes);
      CborCodec.#pushBytes(out, encoded, limits.maxBytes);
      return;
    }
    if (value instanceof Uint8Array) {
      CborCodec.#writeHeader(2, value.length, out, limits.maxBytes);
      CborCodec.#pushBytes(out, value, limits.maxBytes);
      return;
    }
    if (value instanceof Date) {
      if (!Number.isFinite(value.getTime())) {
        throw new RangeError("Cannot encode Invalid Date to CBOR.");
      }
      const encoded = CborCodec.#textEncoder.encode(value.toISOString());
      CborCodec.#writeHeader(3, encoded.length, out, limits.maxBytes);
      CborCodec.#pushBytes(out, encoded, limits.maxBytes);
      return;
    }
    if (Array.isArray(value)) {
      if (value.length > limits.maxContainerLength) {
        throw new RangeError(
          `CBOR array length ${value.length} exceeds maxContainerLength ${limits.maxContainerLength}.`,
        );
      }
      if (ancestors.has(value)) {
        throw new TypeError("Cannot encode circular reference to CBOR.");
      }
      ancestors.add(value);
      try {
        CborCodec.#writeHeader(4, value.length, out, limits.maxBytes);
        for (const item of value) {
          CborCodec.#writeValue(item, out, depth + 1, ancestors, limits);
        }
      } finally {
        ancestors.delete(value);
      }
      return;
    }
    if (typeof value === "object") {
      if (ancestors.has(value)) {
        throw new TypeError("Cannot encode circular reference to CBOR.");
      }
      const entries = Object.entries(value);
      if (entries.length > limits.maxContainerLength) {
        throw new RangeError(
          `CBOR map length ${entries.length} exceeds maxContainerLength ${limits.maxContainerLength}.`,
        );
      }
      ancestors.add(value);
      try {
        CborCodec.#writeHeader(5, entries.length, out, limits.maxBytes);
        for (const [key, entryVal] of entries) {
          CborCodec.#writeValue(key, out, depth + 1, ancestors, limits);
          CborCodec.#writeValue(entryVal, out, depth + 1, ancestors, limits);
        }
      } finally {
        ancestors.delete(value);
      }
      return;
    }
    throw new TypeError(`Cannot encode value of type "${typeof value}" to CBOR.`);
  }

  static #decodeFloat16(half: number): number {
    const sign = Math.floor(half / 32_768);
    const exp = Math.floor(half / 1024) % 32;
    const mant = half % 1024;

    if (exp === 0) {
      const value = mant * 2 ** -24;
      return sign === 1 ? -value : value;
    }
    if (exp === 31) {
      if (mant === 0) {
        return sign === 1 ? -Infinity : Infinity;
      }
      return Number.NaN;
    }
    const value = (1024 + mant) * 2 ** (exp - 25);
    return sign === 1 ? -value : value;
  }

  static #mapKeyToString(rawKey: unknown): string {
    if (typeof rawKey === "string") {
      return rawKey;
    }
    if (
      typeof rawKey === "number" ||
      typeof rawKey === "bigint" ||
      typeof rawKey === "boolean" ||
      rawKey === null ||
      rawKey === undefined
    ) {
      return String(rawKey);
    }
    throw new TypeError("CBOR map keys must be scalar values.");
  }

  #requireBytes(count: number): number {
    if (
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count > this.#bytes.byteLength - this.#offset
    ) {
      throw new RangeError("Unexpected end of CBOR input.");
    }
    return this.#offset;
  }

  #readUint(additional: number): number | bigint {
    if (additional < 24) {
      return additional;
    }
    if (additional === 24) {
      const offset = this.#requireBytes(1);
      this.#offset += 1;
      return this.#view.getUint8(offset);
    }
    if (additional === 25) {
      const offset = this.#requireBytes(2);
      this.#offset += 2;
      return this.#view.getUint16(offset, false);
    }
    if (additional === 26) {
      const offset = this.#requireBytes(4);
      this.#offset += 4;
      return this.#view.getUint32(offset, false);
    }
    if (additional === 27) {
      const offset = this.#requireBytes(8);
      this.#offset += 8;
      return this.#view.getBigUint64(offset, false);
    }
    throw new RangeError(`Unsupported CBOR additional info: ${additional}.`);
  }

  #readLength(additional: number): number {
    const raw = this.#readUint(additional);
    if (typeof raw === "bigint") {
      if (raw > CborCodec.#maxSafeIntBig) {
        throw new RangeError("CBOR length exceeds Number.MAX_SAFE_INTEGER.");
      }
      return Number(raw);
    }
    return raw;
  }

  #readValue(depth: number): unknown {
    if (depth > this.#maxDepth) {
      throw new RangeError(`CBOR nesting depth exceeds maximum of ${this.#maxDepth}.`);
    }

    const initialOffset = this.#requireBytes(1);
    const initial = this.#view.getUint8(initialOffset);
    this.#offset += 1;
    const majorType = Math.floor(initial / 32);
    const additional = initial % 32;

    switch (majorType) {
      case 0: {
        const raw = this.#readUint(additional);
        if (typeof raw === "bigint") {
          if (raw <= CborCodec.#maxSafeIntBig) {
            return Number(raw);
          }
          if (this.#allowBigInt) {
            return raw;
          }
          throw new RangeError("CBOR 64-bit unsigned integer exceeds Number.MAX_SAFE_INTEGER.");
        }
        return raw;
      }
      case 1: {
        const raw = this.#readUint(additional);
        if (typeof raw === "bigint") {
          if (raw <= CborCodec.#maxSafeNegMagBig) {
            return Number(-1n - raw);
          }
          if (this.#allowBigInt) {
            return -1n - raw;
          }
          throw new RangeError("CBOR 64-bit negative integer is below Number.MIN_SAFE_INTEGER.");
        }
        return -1 - raw;
      }
      case 2: {
        const len = this.#readLength(additional);
        const start = this.#requireBytes(len);
        this.#offset += len;
        return this.#bytes.slice(start, start + len);
      }
      case 3: {
        const len = this.#readLength(additional);
        const start = this.#requireBytes(len);
        this.#offset += len;
        return CborCodec.#textDecoder.decode(this.#bytes.subarray(start, start + len));
      }
      case 4: {
        const len = this.#readLength(additional);
        if (len > this.#maxContainerLength) {
          throw new RangeError(
            `CBOR array length ${len} exceeds maxContainerLength ${this.#maxContainerLength}.`,
          );
        }
        if (len > this.#bytes.byteLength - this.#offset) {
          throw new RangeError("Unexpected end of CBOR input.");
        }
        const items: unknown[] = [];
        for (let idx = 0; idx < len; idx += 1) {
          items.push(this.#readValue(depth + 1));
        }
        return items;
      }
      case 5: {
        const len = this.#readLength(additional);
        if (len > this.#maxContainerLength) {
          throw new RangeError(
            `CBOR map length ${len} exceeds maxContainerLength ${this.#maxContainerLength}.`,
          );
        }
        if (len * 2 > this.#bytes.byteLength - this.#offset) {
          throw new RangeError("Unexpected end of CBOR input.");
        }
        const obj: Record<string, unknown> = {};
        const seenKeys = this.#rejectDuplicateKeys ? new Set<string>() : undefined;
        for (let idx = 0; idx < len; idx += 1) {
          const key = CborCodec.#mapKeyToString(this.#readValue(depth + 1));
          const entryVal = this.#readValue(depth + 1);
          if (seenKeys !== undefined) {
            if (seenKeys.has(key)) {
              throw new Error(`Duplicate CBOR map key: "${key}".`);
            }
            seenKeys.add(key);
          }
          if (CborCodec.#forbiddenKeys.has(key)) {
            continue;
          }
          Object.defineProperty(obj, key, {
            value: entryVal,
            enumerable: true,
            writable: true,
            configurable: true,
          });
        }
        return obj;
      }
      case 7: {
        if (additional === 20) {
          return false;
        }
        if (additional === 21) {
          return true;
        }
        if (additional === 22) {
          return null;
        }
        if (additional === 23) {
          return undefined;
        }
        if (additional === 25) {
          const offset = this.#requireBytes(2);
          this.#offset += 2;
          return CborCodec.#decodeFloat16(this.#view.getUint16(offset, false));
        }
        if (additional === 26) {
          const offset = this.#requireBytes(4);
          this.#offset += 4;
          return this.#view.getFloat32(offset, false);
        }
        if (additional === 27) {
          const offset = this.#requireBytes(8);
          this.#offset += 8;
          return this.#view.getFloat64(offset, false);
        }
        throw new RangeError(`Unsupported CBOR simple/float additional info: ${additional}.`);
      }
      default: {
        throw new RangeError(`Unsupported CBOR major type: ${majorType}.`);
      }
    }
  }
}
