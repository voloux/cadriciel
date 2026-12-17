import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import type { CryptoEnvelopeHeader } from "../types/crypto_envelope_header.js";

export class EnvelopeCipher {
  static readonly #MAGIC_BYTE_0 = 0x56;
  static readonly #MAGIC_BYTE_1 = 0x51;
  static readonly #V1_FORMAT_VERSION = 1;
  static readonly #V2_FORMAT_VERSION = 2;
  static readonly #NONCE_BYTES = 12;
  static readonly #TAG_BYTES = 16;
  static readonly #DEK_BYTES = 32;
  static readonly #MAX_UINT16 = 65_535;
  static readonly #MAX_UINT32 = 4_294_967_295;

  readonly #dekCache = new Map<
    string,
    {
      readonly dek: Buffer;
      readonly wrappedDek: Buffer | undefined;
      encryptCount: number;
      readonly expiresAtMs: number;
    }
  >();
  readonly #maxDekCacheEntries: number;
  readonly #dekCacheTtlMs: number;
  readonly #maxEncryptionsPerDek: number;
  readonly #envelopeVersion: 1 | 2;

  constructor(
    options: {
      readonly maxDekCacheEntries?: number;
      readonly dekCacheTtlMs?: number;
      readonly maxEncryptionsPerDek?: number;
      readonly envelopeVersion?: 1 | 2;
    } = {},
  ) {
    const rawMaxEntries = options.maxDekCacheEntries ?? 256;
    if (!Number.isFinite(rawMaxEntries) || rawMaxEntries < 0) {
      throw new RangeError("maxDekCacheEntries must be a non-negative finite number.");
    }
    this.#maxDekCacheEntries = Math.floor(rawMaxEntries);

    const rawTtlMs = options.dekCacheTtlMs ?? 60_000;
    if (!Number.isFinite(rawTtlMs) || rawTtlMs <= 0) {
      throw new RangeError("dekCacheTtlMs must be a positive finite number.");
    }
    this.#dekCacheTtlMs = Math.max(1, Math.floor(rawTtlMs));

    const rawMaxEncryptions = options.maxEncryptionsPerDek ?? 10_000;
    if (!Number.isFinite(rawMaxEncryptions) || rawMaxEncryptions <= 0) {
      throw new RangeError("maxEncryptionsPerDek must be a positive finite number.");
    }
    this.#maxEncryptionsPerDek = Math.max(1, Math.floor(rawMaxEncryptions));

    const version: number = options.envelopeVersion ?? EnvelopeCipher.#V2_FORMAT_VERSION;
    if (
      version !== EnvelopeCipher.#V1_FORMAT_VERSION &&
      version !== EnvelopeCipher.#V2_FORMAT_VERSION
    ) {
      throw new RangeError(`Unsupported envelopeVersion: ${String(version)}.`);
    }
    this.#envelopeVersion = version;
  }

  get isCacheEnabled(): boolean {
    return this.#maxDekCacheEntries > 0;
  }

  get envelopeVersion(): 1 | 2 {
    return this.#envelopeVersion;
  }

  clear(): void {
    for (const entry of this.#dekCache.values()) {
      entry.dek.fill(0);
    }
    this.#dekCache.clear();
  }

  dispose(): void {
    this.clear();
  }

  getOrCreateSessionDek(
    cacheKey: string,
    wrapFn: (dek: Buffer) => Buffer,
  ): { readonly dek: Buffer; readonly wrappedDek: Buffer } {
    const now = Date.now();
    if (this.#maxDekCacheEntries > 0) {
      const cached = this.#dekCache.get(cacheKey);
      if (cached !== undefined) {
        if (
          cached.expiresAtMs > now &&
          cached.wrappedDek !== undefined &&
          cached.encryptCount < this.#maxEncryptionsPerDek
        ) {
          cached.encryptCount += 1;
          this.#dekCache.delete(cacheKey);
          this.#dekCache.set(cacheKey, cached);
          return { dek: cached.dek, wrappedDek: cached.wrappedDek };
        }
        cached.dek.fill(0);
        this.#dekCache.delete(cacheKey);
      }
    }

    const dek = randomBytes(EnvelopeCipher.#DEK_BYTES);
    let wrappedDek: Buffer;
    try {
      wrappedDek = wrapFn(dek);
    } catch (error) {
      dek.fill(0);
      throw error;
    }

    if (this.#maxDekCacheEntries > 0) {
      this.#storeDek(
        cacheKey,
        { dek, wrappedDek, encryptCount: 1, expiresAtMs: now + this.#dekCacheTtlMs },
        now,
      );
    }
    return { dek, wrappedDek };
  }

  getCachedUnwrappedDek(cacheKey: string, unwrapFn: () => Buffer): Buffer {
    const now = Date.now();
    if (this.#maxDekCacheEntries > 0) {
      const cached = this.#dekCache.get(cacheKey);
      if (cached !== undefined) {
        if (cached.expiresAtMs > now) {
          this.#dekCache.delete(cacheKey);
          this.#dekCache.set(cacheKey, cached);
          return cached.dek;
        }
        cached.dek.fill(0);
        this.#dekCache.delete(cacheKey);
      }
    }

    const dek = unwrapFn();
    if (this.#maxDekCacheEntries > 0) {
      this.#storeDek(
        cacheKey,
        { dek, wrappedDek: undefined, encryptCount: 0, expiresAtMs: now + this.#dekCacheTtlMs },
        now,
      );
    }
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
    const cipher = createCipheriv("aes-256-gcm", input.dek, nonce, {
      authTagLength: EnvelopeCipher.#TAG_BYTES,
    });
    if (this.#envelopeVersion === EnvelopeCipher.#V2_FORMAT_VERSION) {
      const v2Aad = EnvelopeCipher.#buildV2Aad(
        this.#envelopeVersion,
        input.suiteId,
        input.keyId,
        input.wrappedDek,
        nonce,
        input.aad,
      );
      cipher.setAAD(v2Aad);
    } else if (input.aad !== undefined) {
      cipher.setAAD(input.aad);
    }
    const ciphertext = Buffer.concat([cipher.update(input.plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return EnvelopeCipher.encodeHeader({
      version: this.#envelopeVersion,
      suiteId: input.suiteId,
      keyId: input.keyId,
      wrappedDek: input.wrappedDek,
      nonce,
      authTag,
      ciphertext,
    });
  }

  decryptWithDek(header: CryptoEnvelopeHeader, dek: Buffer, aad?: Uint8Array): Uint8Array {
    if (
      header.version !== EnvelopeCipher.#V1_FORMAT_VERSION &&
      header.version !== EnvelopeCipher.#V2_FORMAT_VERSION
    ) {
      throw new Error(`Unsupported cryptographic envelope version: ${header.version}.`);
    }
    if (header.nonce.length !== EnvelopeCipher.#NONCE_BYTES) {
      throw new Error(
        `Invalid envelope nonce length: expected ${EnvelopeCipher.#NONCE_BYTES}, got ${header.nonce.length}.`,
      );
    }
    if (header.authTag.length !== EnvelopeCipher.#TAG_BYTES) {
      throw new Error(
        `Invalid envelope auth tag length: expected ${EnvelopeCipher.#TAG_BYTES}, got ${header.authTag.length}.`,
      );
    }
    const decipher = createDecipheriv("aes-256-gcm", dek, header.nonce, {
      authTagLength: EnvelopeCipher.#TAG_BYTES,
    });
    decipher.setAuthTag(header.authTag);
    if (header.version === EnvelopeCipher.#V2_FORMAT_VERSION) {
      const v2Aad = EnvelopeCipher.#buildV2Aad(
        header.version,
        header.suiteId,
        header.keyId,
        header.wrappedDek,
        header.nonce,
        aad,
      );
      decipher.setAAD(v2Aad);
    } else if (aad !== undefined) {
      decipher.setAAD(aad);
    }
    const plaintext = Buffer.concat([decipher.update(header.ciphertext), decipher.final()]);
    return new Uint8Array(plaintext.buffer, plaintext.byteOffset, plaintext.byteLength);
  }

  static encodeHeader(header: CryptoEnvelopeHeader): Uint8Array {
    if (
      header.version !== EnvelopeCipher.#V1_FORMAT_VERSION &&
      header.version !== EnvelopeCipher.#V2_FORMAT_VERSION
    ) {
      throw new Error(`Unsupported cryptographic envelope version: ${header.version}.`);
    }
    const suiteBuf = Buffer.from(header.suiteId, "utf8");
    const keyIdBuf = Buffer.from(header.keyId, "utf8");
    const wrappedBuf = Buffer.from(
      header.wrappedDek.buffer,
      header.wrappedDek.byteOffset,
      header.wrappedDek.byteLength,
    );
    const nonceBuf = Buffer.from(
      header.nonce.buffer,
      header.nonce.byteOffset,
      header.nonce.byteLength,
    );
    const tagBuf = Buffer.from(
      header.authTag.buffer,
      header.authTag.byteOffset,
      header.authTag.byteLength,
    );
    const cipherBuf = Buffer.from(
      header.ciphertext.buffer,
      header.ciphertext.byteOffset,
      header.ciphertext.byteLength,
    );

    if (suiteBuf.length > EnvelopeCipher.#MAX_UINT16) {
      throw new RangeError(
        `Envelope suiteId exceeds maximum length of ${EnvelopeCipher.#MAX_UINT16} bytes.`,
      );
    }
    if (keyIdBuf.length > EnvelopeCipher.#MAX_UINT16) {
      throw new RangeError(
        `Envelope keyId exceeds maximum length of ${EnvelopeCipher.#MAX_UINT16} bytes.`,
      );
    }
    if (wrappedBuf.length > EnvelopeCipher.#MAX_UINT32) {
      throw new RangeError(
        `Envelope wrappedDek exceeds maximum length of ${EnvelopeCipher.#MAX_UINT32} bytes.`,
      );
    }
    if (nonceBuf.length !== EnvelopeCipher.#NONCE_BYTES) {
      throw new RangeError(
        `Envelope nonce must be exactly ${EnvelopeCipher.#NONCE_BYTES} bytes (got ${nonceBuf.length}).`,
      );
    }
    if (tagBuf.length !== EnvelopeCipher.#TAG_BYTES) {
      throw new RangeError(
        `Envelope authTag must be exactly ${EnvelopeCipher.#TAG_BYTES} bytes (got ${tagBuf.length}).`,
      );
    }

    const prefix = Buffer.allocUnsafe(3 + 2 + suiteBuf.length + 2 + keyIdBuf.length + 4);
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
    const minHeaderBytes = 3 + 2 + 2 + 4 + EnvelopeCipher.#NONCE_BYTES + EnvelopeCipher.#TAG_BYTES;
    if (
      buf.length < minHeaderBytes ||
      buf.readUInt8(0) !== EnvelopeCipher.#MAGIC_BYTE_0 ||
      buf.readUInt8(1) !== EnvelopeCipher.#MAGIC_BYTE_1
    ) {
      throw new Error("Invalid or corrupted cryptographic envelope header.");
    }
    const version = buf.readUInt8(2);
    if (
      version !== EnvelopeCipher.#V1_FORMAT_VERSION &&
      version !== EnvelopeCipher.#V2_FORMAT_VERSION
    ) {
      throw new Error(`Unsupported cryptographic envelope version: ${version}.`);
    }

    let offset = 3;
    if (offset + 2 > buf.length) {
      throw new Error("Truncated cryptographic envelope header (suite length).");
    }
    const suiteLen = buf.readUInt16BE(offset);
    offset += 2;
    if (offset + suiteLen > buf.length) {
      throw new Error("Truncated cryptographic envelope header (suiteId).");
    }
    const suiteId = buf.subarray(offset, offset + suiteLen).toString("utf8");
    offset += suiteLen;

    if (offset + 2 > buf.length) {
      throw new Error("Truncated cryptographic envelope header (keyId length).");
    }
    const keyIdLen = buf.readUInt16BE(offset);
    offset += 2;
    if (offset + keyIdLen > buf.length) {
      throw new Error("Truncated cryptographic envelope header (keyId).");
    }
    const keyId = buf.subarray(offset, offset + keyIdLen).toString("utf8");
    offset += keyIdLen;

    if (offset + 4 > buf.length) {
      throw new Error("Truncated cryptographic envelope header (wrappedDek length).");
    }
    const wrappedLen = buf.readUInt32BE(offset);
    offset += 4;
    if (offset + wrappedLen > buf.length) {
      throw new Error("Truncated cryptographic envelope header (wrappedDek).");
    }
    const wrappedDek = new Uint8Array(buf.subarray(offset, offset + wrappedLen));
    offset += wrappedLen;

    if (offset + EnvelopeCipher.#NONCE_BYTES > buf.length) {
      throw new Error("Truncated cryptographic envelope header (nonce).");
    }
    const nonce = new Uint8Array(buf.subarray(offset, offset + EnvelopeCipher.#NONCE_BYTES));
    offset += EnvelopeCipher.#NONCE_BYTES;

    if (offset + EnvelopeCipher.#TAG_BYTES > buf.length) {
      throw new Error("Truncated cryptographic envelope header (authTag).");
    }
    const authTag = new Uint8Array(buf.subarray(offset, offset + EnvelopeCipher.#TAG_BYTES));
    offset += EnvelopeCipher.#TAG_BYTES;

    const ciphertext = new Uint8Array(buf.subarray(offset));

    return { version, suiteId, keyId, wrappedDek, nonce, authTag, ciphertext };
  }

  static #buildV2Aad(
    version: number,
    suiteId: string,
    keyId: string,
    wrappedDek: Uint8Array,
    nonce: Uint8Array,
    callerAad?: Uint8Array,
  ): Buffer {
    const suiteBuf = Buffer.from(suiteId, "utf8");
    const keyIdBuf = Buffer.from(keyId, "utf8");
    const wrappedBuf = Buffer.from(wrappedDek.buffer, wrappedDek.byteOffset, wrappedDek.byteLength);
    const nonceBuf = Buffer.from(nonce.buffer, nonce.byteOffset, nonce.byteLength);
    const callerBuf =
      callerAad === undefined
        ? undefined
        : Buffer.from(callerAad.buffer, callerAad.byteOffset, callerAad.byteLength);

    if (suiteBuf.length > EnvelopeCipher.#MAX_UINT16) {
      throw new RangeError(
        `Envelope suiteId exceeds maximum length of ${EnvelopeCipher.#MAX_UINT16} bytes.`,
      );
    }
    if (keyIdBuf.length > EnvelopeCipher.#MAX_UINT16) {
      throw new RangeError(
        `Envelope keyId exceeds maximum length of ${EnvelopeCipher.#MAX_UINT16} bytes.`,
      );
    }
    if (wrappedBuf.length > EnvelopeCipher.#MAX_UINT32) {
      throw new RangeError(
        `Envelope wrappedDek exceeds maximum length of ${EnvelopeCipher.#MAX_UINT32} bytes.`,
      );
    }
    if (nonceBuf.length !== EnvelopeCipher.#NONCE_BYTES) {
      throw new RangeError(
        `Envelope nonce must be exactly ${EnvelopeCipher.#NONCE_BYTES} bytes (got ${nonceBuf.length}).`,
      );
    }

    const callerLen = callerBuf === undefined ? 0 : callerBuf.length;
    const totalLen =
      3 +
      2 +
      suiteBuf.length +
      2 +
      keyIdBuf.length +
      4 +
      wrappedBuf.length +
      EnvelopeCipher.#NONCE_BYTES +
      1 +
      4 +
      callerLen;

    const aadBuf = Buffer.allocUnsafe(totalLen);
    let offset = 0;
    aadBuf.writeUInt8(EnvelopeCipher.#MAGIC_BYTE_0, offset);
    offset += 1;
    aadBuf.writeUInt8(EnvelopeCipher.#MAGIC_BYTE_1, offset);
    offset += 1;
    aadBuf.writeUInt8(version, offset);
    offset += 1;
    aadBuf.writeUInt16BE(suiteBuf.length, offset);
    offset += 2;
    suiteBuf.copy(aadBuf, offset);
    offset += suiteBuf.length;
    aadBuf.writeUInt16BE(keyIdBuf.length, offset);
    offset += 2;
    keyIdBuf.copy(aadBuf, offset);
    offset += keyIdBuf.length;
    aadBuf.writeUInt32BE(wrappedBuf.length, offset);
    offset += 4;
    wrappedBuf.copy(aadBuf, offset);
    offset += wrappedBuf.length;
    nonceBuf.copy(aadBuf, offset);
    offset += nonceBuf.length;
    aadBuf.writeUInt8(callerBuf === undefined ? 0 : 1, offset);
    offset += 1;
    aadBuf.writeUInt32BE(callerLen, offset);
    offset += 4;
    if (callerBuf !== undefined && callerLen > 0) {
      callerBuf.copy(aadBuf, offset);
    }
    return aadBuf;
  }

  #storeDek(
    cacheKey: string,
    entry: {
      readonly dek: Buffer;
      readonly wrappedDek: Buffer | undefined;
      encryptCount: number;
      readonly expiresAtMs: number;
    },
    now: number,
  ): void {
    if (this.#maxDekCacheEntries === 0) {
      return;
    }

    const existing = this.#dekCache.get(cacheKey);
    if (existing !== undefined) {
      if (existing.dek !== entry.dek) {
        existing.dek.fill(0);
      }
      this.#dekCache.delete(cacheKey);
      this.#dekCache.set(cacheKey, entry);
      return;
    }

    if (this.#dekCache.size >= this.#maxDekCacheEntries) {
      for (const [key, cached] of this.#dekCache.entries()) {
        if (
          cached.expiresAtMs <= now ||
          (cached.wrappedDek !== undefined && cached.encryptCount >= this.#maxEncryptionsPerDek)
        ) {
          cached.dek.fill(0);
          this.#dekCache.delete(key);
        }
      }
    }

    if (this.#dekCache.size >= this.#maxDekCacheEntries) {
      const oldest = this.#dekCache.entries().next().value;
      if (oldest !== undefined) {
        const [oldestKey, oldestEntry] = oldest;
        oldestEntry.dek.fill(0);
        this.#dekCache.delete(oldestKey);
      }
    }

    this.#dekCache.set(cacheKey, entry);
  }
}
