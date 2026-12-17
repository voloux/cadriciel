import * as nodeCrypto from "node:crypto";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  sign as cryptoSign,
  verify as cryptoVerify,
} from "node:crypto";

import { err, internalFault, ok, transientFault } from "../../result-pipeline/index.js";
import { EnvelopeCipher } from "../envelope/envelope_cipher.js";
import { BlindIndexEngine } from "../runtime/blind_index_engine.js";
import { PqcRuntimeInspector } from "../runtime/pqc_runtime_inspector.js";

import type { KeyObject } from "node:crypto";

import type { AdapterCapabilities, CryptoProviderPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { KmsPqcCryptoConfig } from "../types/kms_pqc_crypto_config.js";
import type { PqcRuntimeReport } from "../types/pqc_runtime_report.js";

export class NodePqcCryptoAdapter implements CryptoProviderPort {
  static readonly #WRAP_TAG_BYTES = 16;
  static readonly #WRAP_NONCE_BYTES = 12;
  static readonly #WRAP_DEK_BYTES = 32;
  static readonly #WRAP_MIN_BYTES = 4 + 12 + 16 + 32;

  readonly name: string;
  readonly capabilities: AdapterCapabilities;

  readonly #config: KmsPqcCryptoConfig;
  readonly #runtimeReport: PqcRuntimeReport;
  readonly #envelopeCipher: EnvelopeCipher;
  readonly #shimActive: boolean;
  readonly #maxRetainedKeyVersions: number | undefined;
  readonly #blindIndexOptions: {
    readonly normalization?: "NFC" | "NFKC" | "none";
    readonly caseFolding?: boolean;
  };

  readonly #kemKeyrings = new Map<
    string,
    Map<
      string,
      {
        readonly keyId: string;
        readonly algorithm: string;
        readonly native: boolean;
        readonly publicKey?: KeyObject;
        readonly privateKey?: KeyObject;
        readonly shimKek?: Buffer;
      }
    >
  >();
  readonly #activeKemKeyIds = new Map<string, string>();

  readonly #signKeyrings = new Map<
    string,
    Map<
      string,
      {
        readonly keyId: string;
        readonly baseAlgorithm: string;
        readonly algorithm: string;
        readonly native: boolean;
        readonly publicKey: KeyObject;
        readonly privateKey: KeyObject;
        readonly classicalPublicKey?: KeyObject;
        readonly classicalPrivateKey?: KeyObject;
      }
    >
  >();
  readonly #activeSignKeyIds = new Map<string, string>();

  readonly #blindIndexKeyrings = new Map<
    string,
    Map<string, { readonly keyId: string; readonly key: Buffer }>
  >();
  readonly #activeBlindIndexKeyIds = new Map<string, string>();
  #rotationCounter = 0;

  constructor(config: KmsPqcCryptoConfig) {
    this.#config = config;
    this.#runtimeReport = PqcRuntimeInspector.inspect();
    const allNativePqc =
      this.#runtimeReport.nativeMlKem768 &&
      this.#runtimeReport.nativeMlDsa65 &&
      this.#runtimeReport.nativeSlhDsa;
    const allowShim = config.mode === "pqc-only" ? false : (config.allowNode22Shim ?? true);
    if (!allNativePqc && !allowShim) {
      throw new Error(
        `Strict PQC mode ("${config.mode ?? "pqc-only"}") requires native Node.js 24.7+ OpenSSL 3.5+ PQC primitives (detected Node ${this.#runtimeReport.nodeVersion}, OpenSSL ${this.#runtimeReport.opensslVersion}).`,
      );
    }
    this.#shimActive = !allNativePqc;
    this.#maxRetainedKeyVersions =
      config.maxRetainedKeyVersions === undefined
        ? undefined
        : Math.max(1, Math.floor(config.maxRetainedKeyVersions));
    this.#envelopeCipher = new EnvelopeCipher({
      ...(config.dekCache?.maxEntries === undefined
        ? {}
        : { maxDekCacheEntries: config.dekCache.maxEntries }),
      ...(config.dekCache?.ttlMs === undefined ? {} : { dekCacheTtlMs: config.dekCache.ttlMs }),
      ...(config.dekCache?.maxEncryptionsPerDek === undefined
        ? {}
        : { maxEncryptionsPerDek: config.dekCache.maxEncryptionsPerDek }),
      ...(config.dekCache?.envelopeVersion === undefined
        ? {}
        : { envelopeVersion: config.dekCache.envelopeVersion }),
    });
    this.#blindIndexOptions = {
      ...(config.blindIndex?.normalization === undefined
        ? {}
        : { normalization: config.blindIndex.normalization }),
      ...(config.blindIndex?.caseFolding === undefined
        ? {}
        : { caseFolding: config.blindIndex.caseFolding }),
    };

    this.name = `kms-pqc-${config.kmsBackend}`;
    this.capabilities = Object.freeze({
      pqcKem: this.#runtimeReport.nativeMlKem768 || allowShim,
      pqcSigning: this.#runtimeReport.nativeMlDsa65 || allowShim,
      slhDsaAudit: this.#runtimeReport.nativeSlhDsa || allowShim,
      tls13HybridPqc: this.#runtimeReport.hybridTlsSupported,
    });

    this.#initKemProfile("fieldEncryption");
    this.#initSignProfile("tokenSigning", config.profiles.tokenSigning?.algorithm ?? "ML-DSA-65");
    this.#initSignProfile(
      "auditSigning",
      config.profiles.auditSigning?.algorithm ?? "SLH-DSA-SHA2-128s",
    );
    this.#initBlindIndexProfile("blindIndex");
  }

  get runtimeReport(): PqcRuntimeReport {
    return this.#runtimeReport;
  }

  get config(): KmsPqcCryptoConfig {
    return this.#config;
  }

  dispose(): void {
    this.#envelopeCipher.dispose();
    for (const keyring of this.#kemKeyrings.values()) {
      for (const entry of keyring.values()) {
        entry.shimKek?.fill(0);
      }
      keyring.clear();
    }
    this.#kemKeyrings.clear();
    this.#activeKemKeyIds.clear();

    for (const keyring of this.#signKeyrings.values()) {
      keyring.clear();
    }
    this.#signKeyrings.clear();
    this.#activeSignKeyIds.clear();

    for (const keyring of this.#blindIndexKeyrings.values()) {
      for (const entry of keyring.values()) {
        entry.key.fill(0);
      }
      keyring.clear();
    }
    this.#blindIndexKeyrings.clear();
    this.#activeBlindIndexKeyIds.clear();
  }

  async encryptEnvelope(
    profile: string,
    plaintext: Uint8Array,
    aad?: Uint8Array,
  ): Promise<Result<Uint8Array, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#getActiveKemKey(profile);
    if (entry === undefined) {
      return err(internalFault(undefined, `Unknown encryption profile "${profile}".`));
    }
    try {
      const cacheKey = `enc:${profile}:${entry.keyId}`;
      const session = this.#envelopeCipher.getOrCreateSessionDek(cacheKey, (dek) =>
        this.#wrapDek(profile, entry, dek),
      );
      try {
        const encrypted = this.#envelopeCipher.encryptWithDek({
          dek: session.dek,
          suiteId: entry.algorithm,
          keyId: entry.keyId,
          wrappedDek: session.wrappedDek,
          plaintext,
          ...(aad === undefined ? {} : { aad }),
        });
        return ok(encrypted);
      } finally {
        if (!this.#envelopeCipher.isCacheEnabled) {
          session.dek.fill(0);
        }
      }
    } catch {
      return err(internalFault(undefined, `Envelope encryption failed for profile "${profile}".`));
    }
  }

  async decryptEnvelope(
    profile: string,
    envelope: Uint8Array,
    aad?: Uint8Array,
  ): Promise<Result<Uint8Array, PlatformFault>> {
    await Promise.resolve();
    try {
      const header = EnvelopeCipher.decodeHeader(envelope);
      const keyring = this.#kemKeyrings.get(profile);
      const entry = keyring?.get(header.keyId);
      if (entry === undefined) {
        return err(
          internalFault(
            undefined,
            `Key "${header.keyId}" not found in encryption profile "${profile}".`,
          ),
        );
      }
      const wrappedHash = createHash("sha256").update(header.wrappedDek).digest("hex");
      const cacheKey = `dec:${profile}:${header.keyId}:${wrappedHash}`;
      const dek = this.#envelopeCipher.getCachedUnwrappedDek(cacheKey, () =>
        this.#unwrapDek(profile, entry, header.wrappedDek),
      );
      try {
        return ok(this.#envelopeCipher.decryptWithDek(header, dek, aad));
      } finally {
        if (!this.#envelopeCipher.isCacheEnabled) {
          dek.fill(0);
        }
      }
    } catch {
      return err(internalFault(undefined, `Envelope decryption failed for profile "${profile}".`));
    }
  }

  async reEncryptIfStale(
    profile: string,
    envelope: Uint8Array,
    aad?: Uint8Array,
  ): Promise<Result<{ readonly envelope: Uint8Array; readonly rotated: boolean }, PlatformFault>> {
    try {
      const header = EnvelopeCipher.decodeHeader(envelope);
      const decrypted = await this.decryptEnvelope(profile, envelope, aad);
      if (!decrypted.ok) {
        return err(decrypted.error);
      }
      try {
        const activeKeyId = this.#activeKemKeyIds.get(profile);
        if (activeKeyId === header.keyId) {
          return ok({ envelope, rotated: false });
        }
        const reEncrypted = await this.encryptEnvelope(profile, decrypted.value, aad);
        if (!reEncrypted.ok) {
          return err(reEncrypted.error);
        }
        return ok({ envelope: reEncrypted.value, rotated: true });
      } finally {
        decrypted.value.fill(0);
      }
    } catch {
      return err(internalFault(undefined, `Re-encryption failed for profile "${profile}".`));
    }
  }

  async computeBlindIndex(profile: string, value: string): Promise<Result<string, PlatformFault>> {
    await Promise.resolve();
    let entry = this.#getActiveBlindIndexKey(profile);
    if (entry === undefined) {
      this.#initBlindIndexProfile(profile);
      entry = this.#getActiveBlindIndexKey(profile);
    }
    if (entry === undefined) {
      return err(internalFault(undefined, `Blind index profile "${profile}" is unavailable.`));
    }
    return ok(
      BlindIndexEngine.compute(entry.key, value, { ...this.#blindIndexOptions, context: profile }),
    );
  }

  async sign(
    profile: string,
    payload: Uint8Array,
  ): Promise<
    Result<
      { readonly signature: Uint8Array; readonly algorithm: string; readonly keyId: string },
      PlatformFault
    >
  > {
    await Promise.resolve();
    const entry = this.#getActiveSignKey(profile);
    if (entry === undefined) {
      return err(internalFault(undefined, `Unknown signing profile "${profile}".`));
    }
    try {
      const primarySig = cryptoSign(null, Buffer.from(payload), entry.privateKey);
      let combinedSig: Buffer = primarySig;
      if (entry.classicalPrivateKey !== undefined) {
        const classicalSig = cryptoSign(null, Buffer.from(payload), entry.classicalPrivateKey);
        const lenPrefix = Buffer.alloc(4);
        lenPrefix.writeUInt32BE(primarySig.length, 0);
        combinedSig = Buffer.concat([lenPrefix, primarySig, classicalSig]);
      }
      return ok({
        signature: new Uint8Array(
          combinedSig.buffer,
          combinedSig.byteOffset,
          combinedSig.byteLength,
        ),
        algorithm: entry.algorithm,
        keyId: entry.keyId,
      });
    } catch {
      return err(internalFault(undefined, `Signing failed for profile "${profile}".`));
    }
  }

  async verify(
    profile: string,
    payload: Uint8Array,
    signature: Uint8Array,
    keyId?: string,
  ): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    const keyring = this.#signKeyrings.get(profile);
    if (keyring === undefined) {
      return err(internalFault(undefined, `Unknown signing profile "${profile}".`));
    }
    const targetId = keyId ?? this.#activeSignKeyIds.get(profile);
    const entry = targetId === undefined ? undefined : keyring.get(targetId);
    if (entry === undefined) {
      return ok(false);
    }
    try {
      const sigBuf = Buffer.from(signature.buffer, signature.byteOffset, signature.byteLength);
      if (entry.classicalPublicKey !== undefined) {
        if (sigBuf.length < 4) {
          return ok(false);
        }
        const primaryLen = sigBuf.readUInt32BE(0);
        if (4 + primaryLen >= sigBuf.length) {
          return ok(false);
        }
        const primarySig = sigBuf.subarray(4, 4 + primaryLen);
        const classicalSig = sigBuf.subarray(4 + primaryLen);
        const okPrimary = cryptoVerify(null, Buffer.from(payload), entry.publicKey, primarySig);
        const okClassical = cryptoVerify(
          null,
          Buffer.from(payload),
          entry.classicalPublicKey,
          classicalSig,
        );
        return ok(okPrimary && okClassical);
      }
      return ok(cryptoVerify(null, Buffer.from(payload), entry.publicKey, sigBuf));
    } catch {
      return ok(false);
    }
  }

  async rotateKey(profile: string): Promise<Result<{ readonly newKeyId: string }, PlatformFault>> {
    await Promise.resolve();
    if (this.#kemKeyrings.has(profile)) {
      const newKeyId = this.#initKemProfile(profile);
      return ok({ newKeyId });
    }
    if (this.#signKeyrings.has(profile)) {
      const current = this.#getActiveSignKey(profile);
      const alg = current?.baseAlgorithm ?? "ML-DSA-65";
      const newKeyId = this.#initSignProfile(profile, alg);
      return ok({ newKeyId });
    }
    if (this.#blindIndexKeyrings.has(profile)) {
      const newKeyId = this.#initBlindIndexProfile(profile);
      return ok({ newKeyId });
    }
    return err(transientFault("UNKNOWN_CRYPTO_PROFILE", `Profile "${profile}" is not registered.`));
  }

  async selfTest(): Promise<Result<void, PlatformFault>> {
    const sample = Buffer.from("voloux-pqc-self-test", "utf8");
    const enc = await this.encryptEnvelope("fieldEncryption", sample);
    if (!enc.ok) {
      return err(enc.error);
    }
    const dec = await this.decryptEnvelope("fieldEncryption", enc.value);
    if (!dec.ok) {
      return err(dec.error);
    }
    if (Buffer.from(dec.value).toString("utf8") !== "voloux-pqc-self-test") {
      return err(internalFault(undefined, "CryptoProvider envelope self-test mismatch."));
    }

    const signed = await this.sign("tokenSigning", sample);
    if (!signed.ok) {
      return err(signed.error);
    }
    const verified = await this.verify(
      "tokenSigning",
      sample,
      signed.value.signature,
      signed.value.keyId,
    );
    if (!verified.ok) {
      return err(verified.error);
    }
    if (!verified.value) {
      return err(internalFault(undefined, "CryptoProvider tokenSigning self-test failed."));
    }

    const auditSigned = await this.sign("auditSigning", sample);
    if (!auditSigned.ok) {
      return err(auditSigned.error);
    }
    const auditVerified = await this.verify(
      "auditSigning",
      sample,
      auditSigned.value.signature,
      auditSigned.value.keyId,
    );
    if (!auditVerified.ok) {
      return err(auditVerified.error);
    }
    if (!auditVerified.value) {
      return err(internalFault(undefined, "CryptoProvider auditSigning self-test failed."));
    }

    const blind1 = await this.computeBlindIndex("blindIndex", "voloux-pqc-self-test");
    if (!blind1.ok) {
      return err(blind1.error);
    }
    const blind2 = await this.computeBlindIndex("blindIndex", "voloux-pqc-self-test");
    if (!blind2.ok) {
      return err(blind2.error);
    }
    const blindOther = await this.computeBlindIndex("blindIndex", "voloux-pqc-self-test-other");
    if (!blindOther.ok) {
      return err(blindOther.error);
    }
    if (
      blind1.value.length !== 64 ||
      blind1.value !== blind2.value ||
      blind1.value === blindOther.value
    ) {
      return err(internalFault(undefined, "CryptoProvider blindIndex self-test failed."));
    }
    return ok(undefined);
  }

  getProfileStatus(profile: string): {
    readonly activeKeyId: string;
    readonly algorithm: string;
    readonly shimActive: boolean;
  } {
    const signEntry = this.#getActiveSignKey(profile);
    if (signEntry !== undefined) {
      return {
        activeKeyId: signEntry.keyId,
        algorithm: signEntry.algorithm,
        shimActive: !signEntry.native,
      };
    }
    const kemEntry = this.#getActiveKemKey(profile);
    if (kemEntry !== undefined) {
      return {
        activeKeyId: kemEntry.keyId,
        algorithm: kemEntry.algorithm,
        shimActive: !kemEntry.native,
      };
    }
    const blindEntry = this.#getActiveBlindIndexKey(profile);
    if (blindEntry !== undefined) {
      return { activeKeyId: blindEntry.keyId, algorithm: "HMAC-SHA256", shimActive: false };
    }
    return { activeKeyId: "uninitialized", algorithm: "none", shimActive: this.#shimActive };
  }

  #initKemProfile(profile: string): string {
    this.#rotationCounter += 1;
    const keyId = `${profile}-v${this.#rotationCounter}`;
    const desiredKem = this.#config.profiles.fieldEncryption?.kem ?? "ML-KEM-768";
    const algorithm = `${desiredKem}+AES-256-GCM`;
    let keyring = this.#kemKeyrings.get(profile);
    if (keyring === undefined) {
      keyring = new Map();
      this.#kemKeyrings.set(profile, keyring);
    }

    if (this.#runtimeReport.nativeMlKem768) {
      const nodeAlg = NodePqcCryptoAdapter.#mapMlKemName(desiredKem);
      const pair = generateKeyPairSync(nodeAlg);
      keyring.set(keyId, {
        keyId,
        algorithm,
        native: true,
        publicKey: pair.publicKey,
        privateKey: pair.privateKey,
      });
    } else if (this.#config.mode === "pqc-only") {
      throw new Error(
        `Strict PQC mode ("pqc-only") forbids KEM shim fallback for profile "${profile}".`,
      );
    } else {
      keyring.set(keyId, {
        keyId,
        algorithm: `${algorithm}:node22-shim`,
        native: false,
        shimKek: randomBytes(32),
      });
    }

    this.#activeKemKeyIds.set(profile, keyId);
    this.#pruneKeyring(keyring, keyId, (entry) => {
      entry.shimKek?.fill(0);
    });
    return keyId;
  }

  #initSignProfile(profile: string, requestedAlg: string): string {
    this.#rotationCounter += 1;
    const keyId = `${profile}-v${this.#rotationCounter}`;
    const isHybrid = this.#config.mode === "hybrid";
    let keyring = this.#signKeyrings.get(profile);
    if (keyring === undefined) {
      keyring = new Map();
      this.#signKeyrings.set(profile, keyring);
    }

    const useNativeSlh = requestedAlg.startsWith("SLH-DSA") && this.#runtimeReport.nativeSlhDsa;
    const useNativeMlDsa = requestedAlg.startsWith("ML-DSA") && this.#runtimeReport.nativeMlDsa65;

    let classicalPublicKey: KeyObject | undefined;
    let classicalPrivateKey: KeyObject | undefined;
    if (isHybrid) {
      const classical = generateKeyPairSync("ed25519");
      classicalPublicKey = classical.publicKey;
      classicalPrivateKey = classical.privateKey;
    }

    if (useNativeSlh) {
      const nodeAlg = NodePqcCryptoAdapter.#mapSlhDsaName(requestedAlg);
      const pair = generateKeyPairSync(nodeAlg);
      keyring.set(keyId, {
        keyId,
        baseAlgorithm: requestedAlg,
        algorithm: isHybrid ? `${requestedAlg}+Ed25519` : requestedAlg,
        native: true,
        publicKey: pair.publicKey,
        privateKey: pair.privateKey,
        ...(classicalPublicKey === undefined ? {} : { classicalPublicKey }),
        ...(classicalPrivateKey === undefined ? {} : { classicalPrivateKey }),
      });
    } else if (useNativeMlDsa) {
      const nodeAlg = NodePqcCryptoAdapter.#mapMlDsaName(requestedAlg);
      const pair = generateKeyPairSync(nodeAlg);
      keyring.set(keyId, {
        keyId,
        baseAlgorithm: requestedAlg,
        algorithm: isHybrid ? `${requestedAlg}+Ed25519` : requestedAlg,
        native: true,
        publicKey: pair.publicKey,
        privateKey: pair.privateKey,
        ...(classicalPublicKey === undefined ? {} : { classicalPublicKey }),
        ...(classicalPrivateKey === undefined ? {} : { classicalPrivateKey }),
      });
    } else if (this.#config.mode === "pqc-only") {
      throw new Error(
        `Strict PQC mode ("pqc-only") forbids Ed25519 shim fallback for signing profile "${profile}" (${requestedAlg}).`,
      );
    } else {
      const shimPair = generateKeyPairSync("ed25519");
      keyring.set(keyId, {
        keyId,
        baseAlgorithm: requestedAlg,
        algorithm: isHybrid ? `${requestedAlg}+Ed25519:node22-shim` : `${requestedAlg}:node22-shim`,
        native: false,
        publicKey: shimPair.publicKey,
        privateKey: shimPair.privateKey,
        ...(classicalPublicKey === undefined ? {} : { classicalPublicKey }),
        ...(classicalPrivateKey === undefined ? {} : { classicalPrivateKey }),
      });
    }

    this.#activeSignKeyIds.set(profile, keyId);
    this.#pruneKeyring(keyring, keyId);
    return keyId;
  }

  #initBlindIndexProfile(profile: string): string {
    this.#rotationCounter += 1;
    const keyId = `${profile}-v${this.#rotationCounter}`;
    let keyring = this.#blindIndexKeyrings.get(profile);
    if (keyring === undefined) {
      keyring = new Map();
      this.#blindIndexKeyrings.set(profile, keyring);
    }
    keyring.set(keyId, { keyId, key: randomBytes(32) });
    this.#activeBlindIndexKeyIds.set(profile, keyId);
    this.#pruneKeyring(keyring, keyId, (entry) => {
      entry.key.fill(0);
    });
    return keyId;
  }

  #pruneKeyring<TEntry>(
    keyring: Map<string, TEntry>,
    activeKeyId: string,
    onEvict?: (entry: TEntry) => void,
  ): void {
    if (this.#maxRetainedKeyVersions === undefined) {
      return;
    }
    while (keyring.size > this.#maxRetainedKeyVersions) {
      let evictedKey: string | undefined;
      for (const key of keyring.keys()) {
        if (key !== activeKeyId) {
          evictedKey = key;
          break;
        }
      }
      if (evictedKey === undefined) {
        break;
      }
      const evictedEntry = keyring.get(evictedKey);
      if (evictedEntry !== undefined && onEvict !== undefined) {
        onEvict(evictedEntry);
      }
      keyring.delete(evictedKey);
    }
  }

  #getActiveKemKey(profile: string) {
    const activeId = this.#activeKemKeyIds.get(profile);
    if (activeId === undefined) {
      return undefined;
    }
    return this.#kemKeyrings.get(profile)?.get(activeId);
  }

  #getActiveSignKey(profile: string) {
    const activeId = this.#activeSignKeyIds.get(profile);
    if (activeId === undefined) {
      return undefined;
    }
    return this.#signKeyrings.get(profile)?.get(activeId);
  }

  #getActiveBlindIndexKey(profile: string) {
    const activeId = this.#activeBlindIndexKeyIds.get(profile);
    if (activeId === undefined) {
      return undefined;
    }
    return this.#blindIndexKeyrings.get(profile)?.get(activeId);
  }

  #wrapDek(
    profile: string,
    entry: {
      readonly keyId: string;
      readonly native: boolean;
      readonly publicKey?: KeyObject;
      readonly shimKek?: Buffer;
    },
    dek: Buffer,
  ): Buffer {
    const wrapInfo = `voloux-dek-wrap:${profile}:${entry.keyId}`;
    if (entry.native && entry.publicKey !== undefined) {
      const encFn: unknown = Reflect.get(nodeCrypto, "encapsulate");
      if (!NodePqcCryptoAdapter.#isEncapsulateFn(encFn)) {
        throw new Error("Native crypto.encapsulate is unavailable on this runtime.");
      }
      let sharedKey: Buffer | undefined;
      let wrappingKey: Buffer | undefined;
      try {
        const kemResult = encFn(entry.publicKey);
        sharedKey = kemResult.sharedKey;
        wrappingKey = Buffer.from(hkdfSync("sha256", sharedKey, Buffer.alloc(0), wrapInfo, 32));
        const nonce = randomBytes(NodePqcCryptoAdapter.#WRAP_NONCE_BYTES);
        const cipher = createCipheriv("aes-256-gcm", wrappingKey, nonce, {
          authTagLength: NodePqcCryptoAdapter.#WRAP_TAG_BYTES,
        });
        const wrapped = Buffer.concat([cipher.update(dek), cipher.final()]);
        const tag = cipher.getAuthTag();
        const ctLen = Buffer.alloc(4);
        ctLen.writeUInt32BE(kemResult.ciphertext.length, 0);
        return Buffer.concat([ctLen, kemResult.ciphertext, nonce, tag, wrapped]);
      } finally {
        sharedKey?.fill(0);
        wrappingKey?.fill(0);
      }
    }
    if (entry.shimKek === undefined) {
      throw new Error("Missing KEK material for shim wrapping.");
    }
    const nonce = randomBytes(NodePqcCryptoAdapter.#WRAP_NONCE_BYTES);
    const cipher = createCipheriv("aes-256-gcm", entry.shimKek, nonce, {
      authTagLength: NodePqcCryptoAdapter.#WRAP_TAG_BYTES,
    });
    cipher.setAAD(Buffer.from(wrapInfo, "utf8"));
    const wrapped = Buffer.concat([cipher.update(dek), cipher.final()]);
    const tag = cipher.getAuthTag();
    const zeroLen = Buffer.alloc(4);
    zeroLen.writeUInt32BE(0, 0);
    return Buffer.concat([zeroLen, nonce, tag, wrapped]);
  }

  #unwrapDek(
    profile: string,
    entry: {
      readonly keyId: string;
      readonly native: boolean;
      readonly privateKey?: KeyObject;
      readonly shimKek?: Buffer;
    },
    wrappedDek: Uint8Array,
  ): Buffer {
    const buf = Buffer.from(wrappedDek.buffer, wrappedDek.byteOffset, wrappedDek.byteLength);
    if (buf.length < NodePqcCryptoAdapter.#WRAP_MIN_BYTES) {
      throw new Error("Invalid or truncated wrapped DEK.");
    }
    const kemCtLen = buf.readUInt32BE(0);
    const expectedLen =
      4 +
      kemCtLen +
      NodePqcCryptoAdapter.#WRAP_NONCE_BYTES +
      NodePqcCryptoAdapter.#WRAP_TAG_BYTES +
      NodePqcCryptoAdapter.#WRAP_DEK_BYTES;
    if (expectedLen !== buf.length) {
      throw new Error("Invalid wrapped DEK length.");
    }

    const wrapInfo = `voloux-dek-wrap:${profile}:${entry.keyId}`;
    let offset = 4;
    let sharedKey: Buffer | undefined;
    let derivedWrappingKey: Buffer | undefined;
    try {
      let wrappingKey: Buffer;
      if (entry.native && entry.privateKey !== undefined) {
        if (kemCtLen === 0) {
          throw new Error("Missing KEM ciphertext for native DEK unwrapping.");
        }
        const kemCiphertext = buf.subarray(offset, offset + kemCtLen);
        offset += kemCtLen;
        const decFn: unknown = Reflect.get(nodeCrypto, "decapsulate");
        if (!NodePqcCryptoAdapter.#isDecapsulateFn(decFn)) {
          throw new Error("Native crypto.decapsulate is unavailable on this runtime.");
        }
        sharedKey = decFn(entry.privateKey, kemCiphertext);
        derivedWrappingKey = Buffer.from(
          hkdfSync("sha256", sharedKey, Buffer.alloc(0), wrapInfo, 32),
        );
        wrappingKey = derivedWrappingKey;
      } else if (!entry.native && entry.shimKek !== undefined) {
        if (kemCtLen !== 0) {
          throw new Error("Unexpected KEM ciphertext for shim DEK unwrapping.");
        }
        wrappingKey = entry.shimKek;
      } else {
        throw new Error("Missing private key material for DEK unwrapping.");
      }

      const nonce = buf.subarray(offset, offset + NodePqcCryptoAdapter.#WRAP_NONCE_BYTES);
      offset += NodePqcCryptoAdapter.#WRAP_NONCE_BYTES;
      const tag = buf.subarray(offset, offset + NodePqcCryptoAdapter.#WRAP_TAG_BYTES);
      offset += NodePqcCryptoAdapter.#WRAP_TAG_BYTES;
      const encryptedDek = buf.subarray(offset);
      const decipher = createDecipheriv("aes-256-gcm", wrappingKey, nonce, {
        authTagLength: NodePqcCryptoAdapter.#WRAP_TAG_BYTES,
      });
      if (!entry.native) {
        decipher.setAAD(Buffer.from(wrapInfo, "utf8"));
      }
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(encryptedDek), decipher.final()]);
    } finally {
      sharedKey?.fill(0);
      derivedWrappingKey?.fill(0);
    }
  }

  static #isEncapsulateFn(
    fn: unknown,
  ): fn is (key: KeyObject) => { readonly sharedKey: Buffer; readonly ciphertext: Buffer } {
    return typeof fn === "function";
  }

  static #isDecapsulateFn(fn: unknown): fn is (key: KeyObject, ciphertext: Uint8Array) => Buffer {
    return typeof fn === "function";
  }

  static #mapMlKemName(name: string): "ml-kem-512" | "ml-kem-768" | "ml-kem-1024" {
    if (name === "ML-KEM-512") {
      return "ml-kem-512";
    }
    if (name === "ML-KEM-1024") {
      return "ml-kem-1024";
    }
    return "ml-kem-768";
  }

  static #mapMlDsaName(name: string): "ml-dsa-44" | "ml-dsa-65" | "ml-dsa-87" {
    if (name === "ML-DSA-44") {
      return "ml-dsa-44";
    }
    if (name === "ML-DSA-87") {
      return "ml-dsa-87";
    }
    return "ml-dsa-65";
  }

  static #mapSlhDsaName(name: string): "slh-dsa-sha2-128s" | "slh-dsa-sha2-128f" {
    if (name === "SLH-DSA-SHA2-128f") {
      return "slh-dsa-sha2-128f";
    }
    return "slh-dsa-sha2-128s";
  }
}
