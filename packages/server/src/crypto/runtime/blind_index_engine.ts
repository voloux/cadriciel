import { createHmac, timingSafeEqual } from "node:crypto";

export class BlindIndexEngine {
  static readonly #HEX_SHA256_PATTERN = /^[0-9a-f]{64}$/i;

  static compute(
    key: Uint8Array,
    value: string,
    options: {
      readonly normalization?: "NFC" | "NFKC" | "none";
      readonly caseFolding?: boolean;
      readonly context?: string;
    } = {},
  ): string {
    if (key.byteLength === 0) {
      throw new Error("Blind index key must not be empty.");
    }
    const normalization = options.normalization ?? "NFC";
    const caseFolding = options.caseFolding ?? true;
    let normalized = value.trim();
    if (normalization !== "none") {
      normalized = normalized.normalize(normalization);
    }
    if (caseFolding) {
      normalized = normalized.toLowerCase();
      if (normalization !== "none") {
        normalized = normalized.normalize(normalization);
      }
    }
    const hmac = createHmac("sha256", key);
    if (options.context !== undefined && options.context.length > 0) {
      const ctxBuf = Buffer.from(options.context, "utf8");
      const lenBuf = Buffer.allocUnsafe(4);
      lenBuf.writeUInt32BE(ctxBuf.length, 0);
      hmac.update(lenBuf);
      hmac.update(ctxBuf);
    }
    hmac.update(normalized, "utf8");
    return hmac.digest("hex");
  }

  static verify(
    key: Uint8Array,
    value: string,
    expectedHex: string,
    options: {
      readonly normalization?: "NFC" | "NFKC" | "none";
      readonly caseFolding?: boolean;
      readonly context?: string;
    } = {},
  ): boolean {
    if (key.byteLength === 0) {
      throw new Error("Blind index key must not be empty.");
    }
    if (!BlindIndexEngine.#HEX_SHA256_PATTERN.test(expectedHex)) {
      return false;
    }
    const computedHex = BlindIndexEngine.compute(key, value, options);
    const computedBuf = Buffer.from(computedHex, "hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (computedBuf.length !== expectedBuf.length) {
      return false;
    }
    return timingSafeEqual(computedBuf, expectedBuf);
  }
}
