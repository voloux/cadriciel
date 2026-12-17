export class CborCodec {
  readonly #bytes: Uint8Array;
  #offset = 0;

  constructor(bytes: Uint8Array) {
    this.#bytes = bytes;
  }

  static encode(value: unknown): Uint8Array {
    const chunks: number[] = [];
    CborCodec.#writeValue(value, chunks);
    return new Uint8Array(chunks);
  }

  static decode(bytes: Uint8Array): unknown {
    return new CborCodec(bytes).#readValue();
  }

  static #writeHeader(majorType: number, value: number, out: number[]): void {
    const prefix = majorType * 32;
    if (value < 24) {
      out.push(prefix + value);
    } else if (value < 256) {
      out.push(prefix + 24, value);
    } else if (value < 65_536) {
      out.push(prefix + 25, Math.floor(value / 256), value % 256);
    } else {
      const buf = new ArrayBuffer(4);
      new DataView(buf).setUint32(0, value, false);
      out.push(prefix + 26, ...new Uint8Array(buf));
    }
  }

  static #writeValue(value: unknown, out: number[]): void {
    if (value === null || value === undefined) {
      out.push(246);
      return;
    }
    if (typeof value === "boolean") {
      out.push(value ? 245 : 244);
      return;
    }
    if (typeof value === "number") {
      if (Number.isInteger(value) && value >= 0 && value <= 4_294_967_295) {
        CborCodec.#writeHeader(0, value, out);
      } else if (Number.isInteger(value) && value < 0 && -1 - value <= 4_294_967_295) {
        CborCodec.#writeHeader(1, -1 - value, out);
      } else {
        const buf = new ArrayBuffer(8);
        new DataView(buf).setFloat64(0, value, false);
        out.push(251, ...new Uint8Array(buf));
      }
      return;
    }
    if (typeof value === "string") {
      const encoded = new TextEncoder().encode(value);
      CborCodec.#writeHeader(3, encoded.length, out);
      for (const byte of encoded) {
        out.push(byte);
      }
      return;
    }
    if (value instanceof Uint8Array) {
      CborCodec.#writeHeader(2, value.length, out);
      for (const byte of value) {
        out.push(byte);
      }
      return;
    }
    if (Array.isArray(value)) {
      CborCodec.#writeHeader(4, value.length, out);
      for (const item of value) {
        CborCodec.#writeValue(item, out);
      }
      return;
    }
    if (typeof value === "object") {
      const entries = Object.entries(value);
      CborCodec.#writeHeader(5, entries.length, out);
      for (const [key, entryVal] of entries) {
        CborCodec.#writeValue(key, out);
        CborCodec.#writeValue(entryVal, out);
      }
    }
  }

  #readLength(additional: number): number {
    if (additional < 24) {
      return additional;
    }
    if (additional === 24) {
      const val = this.#bytes[this.#offset] ?? 0;
      this.#offset += 1;
      return val;
    }
    if (additional === 25) {
      const hi = this.#bytes[this.#offset] ?? 0;
      const lo = this.#bytes[this.#offset + 1] ?? 0;
      this.#offset += 2;
      return hi * 256 + lo;
    }
    if (additional === 26) {
      const view = new DataView(this.#bytes.buffer, this.#bytes.byteOffset + this.#offset, 4);
      this.#offset += 4;
      return view.getUint32(0, false);
    }
    throw new Error(`Unsupported CBOR additional info: ${additional}.`);
  }

  #readValue(): unknown {
    const initial = this.#bytes[this.#offset];
    if (initial === undefined) {
      throw new Error("Unexpected end of CBOR input.");
    }
    this.#offset += 1;
    const majorType = Math.floor(initial / 32);
    const additional = initial % 32;

    switch (majorType) {
      case 0: {
        return this.#readLength(additional);
      }
      case 1: {
        return -1 - this.#readLength(additional);
      }
      case 2: {
        const len = this.#readLength(additional);
        const slice = this.#bytes.slice(this.#offset, this.#offset + len);
        this.#offset += len;
        return slice;
      }
      case 3: {
        const len = this.#readLength(additional);
        const slice = this.#bytes.subarray(this.#offset, this.#offset + len);
        this.#offset += len;
        return new TextDecoder().decode(slice);
      }
      case 4: {
        const len = this.#readLength(additional);
        const items: unknown[] = [];
        for (let idx = 0; idx < len; idx += 1) {
          items.push(this.#readValue());
        }
        return items;
      }
      case 5: {
        const len = this.#readLength(additional);
        const obj: Record<string, unknown> = {};
        for (let idx = 0; idx < len; idx += 1) {
          const key = String(this.#readValue());
          obj[key] = this.#readValue();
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
        if (additional === 27) {
          const view = new DataView(this.#bytes.buffer, this.#bytes.byteOffset + this.#offset, 8);
          this.#offset += 8;
          return view.getFloat64(0, false);
        }
        return undefined;
      }
      default: {
        throw new Error(`Unsupported CBOR major type: ${majorType}.`);
      }
    }
  }
}
