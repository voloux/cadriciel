import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import type { CryptoEnvelopeHeader } from "../types/crypto_envelope_header.js";

export class EnvelopeCipher {
  static readonly #MAGIC_BYTE_0 = 0x56;
  static readonly #MAGIC_BYTE_1 = 0x51;
  static readonly #FORMAT_VERSION = 1;
  static readonly #NONCE_BYTES = 12;
  static readonly #TAG_BYTES = 16;

  readonly #dekCache = new Map<string, { readonly dek: Buffer; readonly expiresAtMs: number }>();
  readonly #maxDekCacheEntries: number;
  readonly #dekCacheTtlMs: number;

  constructor(
    options: { readonly maxDekCacheEntries?: number; readonly dekCacheTtlMs?: number } = {},
  ) {
    this.#maxDekCacheEntries = Math.max(16, options.maxDekCacheEntries ?? 256);
    this.#dekCacheTtlMs = Math.max(1000, options.dekCacheTtlMs ?? 60_000);
  }

  getOrCreateSessionDek(
    cacheKey: string,
    wrapFn: (dek: Buffer) => Buffer,
  ): { readonly dek: Buffer; readonly wrappedDek: Buffer } {
    const cached = this.#dekCache.get(cacheKey);
    const now = Date.now();
    if (cached !== undefined && cached.expiresAtMs > now) {
      return { dek: cached.dek, wrappedDek: wrapFn(cached.dek) };
    }
    const dek = randomBytes(32);
    this.#storeDek(cacheKey, dek, now + this.#dekCacheTtlMs);
    return { dek, wrappedDek: wrapFn(dek) };
  }

  getCachedUnwrappedDek(cacheKey: string, unwrapFn: () => Buffer): Buffer {
    const now = Date.now();
    const cached = this.#dekCache.get(cacheKey);
    if (cached !== undefined && cached.expiresAtMs > now) {
      return cached.dek;
    }
    const dek = unwrapFn();
    this.#storeDek(cacheKey, dek, now + this.#dekCacheTtlMs);
    return dek;
  }

  encryptWithDek(input: {
    readonly dek: Buffer;
    readonly suiteId: string;
    readonly keyId: string;
    readonly wrappedDek: Uint8Array;
    readonly plaintext: Uint8Array;
    readonly aad?: Uint8Array;
  }): Uint8Array {
    const nonce = randomBytes(EnvelopeCipher.#NONCE_BYTES);
    const cipher = createCipheriv("aes-256-gcm", input.dek, nonce);
    if (input.aad !== undefined) {
      cipher.setAAD(input.aad);
    }
    const ciphertext = Buffer.concat([cipher.update(input.plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return EnvelopeCipher.encodeHeader({
      version: EnvelopeCipher.#FORMAT_VERSION,
      suiteId: input.suiteId,
      keyId: input.keyId,
      wrappedDek: input.wrappedDek,
      nonce,
      authTag,
      ciphertext,
    });
  }

  decryptWithDek(header: CryptoEnvelopeHeader, dek: Buffer, aad?: Uint8Array): Uint8Array {
    const decipher = createDecipheriv("aes-256-gcm", dek, header.nonce);
    decipher.setAuthTag(header.authTag);
    if (aad !== undefined) {
      decipher.setAAD(aad);
    }
    const plaintext = Buffer.concat([decipher.update(header.ciphertext), decipher.final()]);
    return new Uint8Array(plaintext.buffer, plaintext.byteOffset, plaintext.byteLength);
  }

  static encodeHeader(header: CryptoEnvelopeHeader): Uint8Array {
    const suiteBuf = Buffer.from(header.suiteId, "utf8");
    const keyIdBuf = Buffer.from(header.keyId, "utf8");
    const wrappedBuf = Buffer.from(header.wrappedDek);
    const nonceBuf = Buffer.from(header.nonce);
    const tagBuf = Buffer.from(header.authTag);
    const cipherBuf = Buffer.from(header.ciphertext);

    const prefix = Buffer.alloc(3 + 2 + suiteBuf.length + 2 + keyIdBuf.length + 4);
    let offset = 0;
    prefix.writeUInt8(EnvelopeCipher.#MAGIC_BYTE_0, offset);
    offset += 1;
    prefix.writeUInt8(EnvelopeCipher.#MAGIC_BYTE_1, offset);
    offset += 1;
    prefix.writeUInt8(header.version, offset);
    offset += 1;
    prefix.writeUInt16BE(suiteBuf.length, offset);
    offset += 2;
    suiteBuf.copy(prefix, offset);
    offset += suiteBuf.length;
    prefix.writeUInt16BE(keyIdBuf.length, offset);
    offset += 2;
    keyIdBuf.copy(prefix, offset);
    offset += keyIdBuf.length;
    prefix.writeUInt32BE(wrappedBuf.length, offset);

    const combined = Buffer.concat([prefix, wrappedBuf, nonceBuf, tagBuf, cipherBuf]);
    return new Uint8Array(combined.buffer, combined.byteOffset, combined.byteLength);
  }

  static decodeHeader(raw: Uint8Array): CryptoEnvelopeHeader {
    const buf = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
    if (
      buf.length < 3 + 2 + 2 + 4 + EnvelopeCipher.#NONCE_BYTES + EnvelopeCipher.#TAG_BYTES ||
      buf.readUInt8(0) !== EnvelopeCipher.#MAGIC_BYTE_0 ||
      buf.readUInt8(1) !== EnvelopeCipher.#MAGIC_BYTE_1
    ) {
      throw new Error("Invalid or corrupted cryptographic envelope header.");
    }
    const version = buf.readUInt8(2);
    let offset = 3;
    const suiteLen = buf.readUInt16BE(offset);
    offset += 2;
    const suiteId = buf.subarray(offset, offset + suiteLen).toString("utf8");
    offset += suiteLen;
    const keyIdLen = buf.readUInt16BE(offset);
    offset += 2;
    const keyId = buf.subarray(offset, offset + keyIdLen).toString("utf8");
    offset += keyIdLen;
    const wrappedLen = buf.readUInt32BE(offset);
    offset += 4;
    const wrappedDek = new Uint8Array(buf.subarray(offset, offset + wrappedLen));
    offset += wrappedLen;
    const nonce = new Uint8Array(buf.subarray(offset, offset + EnvelopeCipher.#NONCE_BYTES));
    offset += EnvelopeCipher.#NONCE_BYTES;
    const authTag = new Uint8Array(buf.subarray(offset, offset + EnvelopeCipher.#TAG_BYTES));
    offset += EnvelopeCipher.#TAG_BYTES;
    const ciphertext = new Uint8Array(buf.subarray(offset));

    return { version, suiteId, keyId, wrappedDek, nonce, authTag, ciphertext };
  }

  #storeDek(cacheKey: string, dek: Buffer, expiresAtMs: number): void {
    if (this.#dekCache.size >= this.#maxDekCacheEntries) {
      const oldestKey = this.#dekCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.#dekCache.delete(oldestKey);
      }
    }
    this.#dekCache.set(cacheKey, { dek, expiresAtMs });
  }
}
