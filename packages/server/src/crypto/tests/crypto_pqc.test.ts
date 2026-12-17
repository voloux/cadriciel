import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { performance } from "node:perf_hooks";
import { describe, it } from "node:test";

import {
  BlindIndexEngine,
  EnvelopeCipher,
  InMemoryPqcCryptoAdapter,
  NodePqcCryptoAdapter,
  PqcRuntimeInspector,
  PqcTokenCodec,
} from "../../../dist/crypto/index.js";
import { InMemoryCacheAdapter } from "../../../dist/database-cache/index.js";
import { DeterministicClock } from "../../../dist/domain/index.js";

import type { PqcTokenClaims } from "../../../dist/crypto/index.js";

function makeClaims(overrides?: Partial<PqcTokenClaims>): PqcTokenClaims {
  return {
    sub: "user-1",
    tenantId: "tenant-1",
    scopes: ["orders:read"],
    roles: ["member"],
    iat: 1_700_000_000,
    exp: 1_700_003_600,
    jti: "jti-1",
    iss: "https://auth.voloux.test",
    aud: ["api.voloux.test", "billing.voloux.test"],
    ...overrides,
  };
}

function isAllZero(buf: Uint8Array): boolean {
  for (const byte of buf) {
    if (byte !== 0) {
      return false;
    }
  }
  return true;
}

void describe("PQC Crypto", () => {
  void describe("EnvelopeCipher", () => {
    void it("round-trips v1/v2 envelopes, rejects malformed/truncated headers and bad authTag length, and enforces v2 header AAD tamper detection", () => {
      const dek = randomBytes(32);
      const wrappedDek = randomBytes(48);
      const plaintext = Buffer.from("confidential-payload", "utf8");
      const aad = Buffer.from("tenant:1", "utf8");

      // v1 and v2 round-trip
      const v1Cipher = new EnvelopeCipher({ envelopeVersion: 1 });
      const v1Raw = v1Cipher.encryptWithDek({
        dek,
        suiteId: "ML-KEM-768+AES-256-GCM",
        keyId: "k1",
        wrappedDek,
        plaintext,
        aad,
      });
      const v1Header = EnvelopeCipher.decodeHeader(v1Raw);
      assert.equal(v1Header.version, 1);
      assert.deepEqual(Buffer.from(v1Cipher.decryptWithDek(v1Header, dek, aad)), plaintext);

      const v2Cipher = new EnvelopeCipher({ envelopeVersion: 2 });
      const v2Raw = v2Cipher.encryptWithDek({
        dek,
        suiteId: "ML-KEM-768+AES-256-GCM",
        keyId: "k1",
        wrappedDek,
        plaintext,
        aad,
      });
      const v2Header = EnvelopeCipher.decodeHeader(v2Raw);
      assert.equal(v2Header.version, 2);
      assert.deepEqual(Buffer.from(v2Cipher.decryptWithDek(v2Header, dek, aad)), plaintext);

      // v2 header AAD tamper rejection (mutating keyId or suiteId fails GCM auth)
      assert.throws(() => {
        v2Cipher.decryptWithDek({ ...v2Header, keyId: "k2" }, dek, aad);
      });
      assert.throws(() => {
        v2Cipher.decryptWithDek({ ...v2Header, suiteId: "OTHER" }, dek, aad);
      });

      // Malformed / truncated headers & authTag length enforcement
      assert.throws(
        () => EnvelopeCipher.decodeHeader(new Uint8Array([0, 1, 2])),
        /Invalid or corrupted/,
      );
      assert.throws(() => EnvelopeCipher.decodeHeader(v2Raw.subarray(0, 42)), /Truncated/);

      const badVersion = new Uint8Array(v2Raw);
      badVersion[2] = 99;
      assert.throws(
        () => EnvelopeCipher.decodeHeader(badVersion),
        /Unsupported cryptographic envelope version/,
      );

      assert.throws(() => {
        EnvelopeCipher.encodeHeader({ ...v2Header, authTag: new Uint8Array(12) });
      }, /authTag must be exactly 16 bytes/);
      assert.throws(() => {
        v2Cipher.decryptWithDek({ ...v2Header, authTag: new Uint8Array(12) }, dek, aad);
      }, /Invalid envelope auth tag length/);
    });

    void it("enforces DEK cache LRU eviction, maxEntries: 0, maxEncryptionsPerDek, and zeroizes DEKs on eviction and dispose", () => {
      // maxDekCacheEntries: 0 disables caching
      const uncached = new EnvelopeCipher({ maxDekCacheEntries: 0 });
      assert.equal(uncached.isCacheEnabled, false);
      let uncachedWraps = 0;
      const first = uncached.getOrCreateSessionDek("k", (d) => {
        uncachedWraps += 1;
        return Buffer.from(d);
      });
      const second = uncached.getOrCreateSessionDek("k", (d) => {
        uncachedWraps += 1;
        return Buffer.from(d);
      });
      assert.equal(uncachedWraps, 2);
      assert.notEqual(first.dek, second.dek);

      // LRU eviction + zeroization on eviction and dispose
      const lru = new EnvelopeCipher({ maxDekCacheEntries: 2, maxEncryptionsPerDek: 2 });
      const sA = lru.getOrCreateSessionDek("a", (d) => Buffer.from(d));
      const sB = lru.getOrCreateSessionDek("b", (d) => Buffer.from(d));
      // Touch "a" so "b" becomes LRU; this is also encryption #2 for "a".
      const sA2 = lru.getOrCreateSessionDek("a", (d) => Buffer.from(d));
      assert.equal(sA2.dek, sA.dek);

      // Inserting "c" should evict "a" (since it hit maxEncryptionsPerDek=2) OR "b", zeroizing evicted buffer.
      const sC = lru.getOrCreateSessionDek("c", (d) => Buffer.from(d));
      assert.equal(isAllZero(sA.dek), true);

      // Next call for "a" creates a brand-new DEK.
      const sANew = lru.getOrCreateSessionDek("a", (d) => Buffer.from(d));
      assert.notEqual(sANew.dek, sA.dek);
      // "b" was evicted as LRU when "a" was re-inserted (cache size 2: c, a)
      assert.equal(isAllZero(sB.dek), true);

      // dispose() zeroizes remaining cached DEKs ("c" and "a")
      lru.dispose();
      assert.equal(isAllZero(sC.dek), true);
      assert.equal(isAllZero(sANew.dek), true);
    });
  });

  void describe("NodePqcCryptoAdapter & InMemoryPqcCryptoAdapter", () => {
    void it("preserves signing algorithms across repeated rotations in hybrid mode, rotates blindIndex, enforces AAD on reEncryptIfStale, enforces pqc-only, passes selfTest, and meets p95 <= 0.3ms cached decrypt SLA", async () => {
      const report = PqcRuntimeInspector.inspect();
      if (report.shimRequired) {
        assert.throws(() => {
          // Even if allowNode22Shim is true, mode: "pqc-only" must forbid shim fallback.
          const disallowed = new NodePqcCryptoAdapter({
            kmsBackend: "local",
            rootKeyId: "root",
            mode: "pqc-only",
            allowNode22Shim: true,
            profiles: {},
          });
          disallowed.dispose();
        }, /Strict PQC mode/);
      } else {
        const strict = new NodePqcCryptoAdapter({
          kmsBackend: "local",
          rootKeyId: "root",
          mode: "pqc-only",
          profiles: {},
        });
        assert.equal(strict.getProfileStatus("tokenSigning").shimActive, false);
        strict.dispose();
      }

      // Repeated rotations preserve configured ML-DSA-87 / SLH-DSA-SHA2-128f without "+Ed25519+Ed25519"
      const hybrid = new InMemoryPqcCryptoAdapter({
        mode: "hybrid",
        profiles: {
          tokenSigning: { algorithm: "ML-DSA-87" },
          auditSigning: { algorithm: "SLH-DSA-SHA2-128f" },
        },
      });
      const initialTokenAlg = hybrid.getProfileStatus("tokenSigning").algorithm;
      const initialAuditAlg = hybrid.getProfileStatus("auditSigning").algorithm;
      assert.equal(initialTokenAlg.startsWith("ML-DSA-87+Ed25519"), true);
      assert.equal(initialAuditAlg.startsWith("SLH-DSA-SHA2-128f+Ed25519"), true);

      await hybrid.rotateKey("tokenSigning");
      await hybrid.rotateKey("tokenSigning");
      await hybrid.rotateKey("auditSigning");
      await hybrid.rotateKey("auditSigning");

      assert.equal(hybrid.getProfileStatus("tokenSigning").algorithm, initialTokenAlg);
      assert.equal(hybrid.getProfileStatus("auditSigning").algorithm, initialAuditAlg);
      assert.equal(
        hybrid.getProfileStatus("tokenSigning").algorithm.includes("+Ed25519+Ed25519"),
        false,
      );

      // ML-DSA-44, default ML-DSA-65, and SLH-DSA-SHA2-128s preservation
      const adapter44 = new InMemoryPqcCryptoAdapter({
        profiles: {
          tokenSigning: { algorithm: "ML-DSA-44" },
          auditSigning: { algorithm: "SLH-DSA-SHA2-128s" },
        },
      });
      const alg44 = adapter44.getProfileStatus("tokenSigning").algorithm;
      const alg128s = adapter44.getProfileStatus("auditSigning").algorithm;
      await adapter44.rotateKey("tokenSigning");
      await adapter44.rotateKey("auditSigning");
      assert.equal(adapter44.getProfileStatus("tokenSigning").algorithm, alg44);
      assert.equal(adapter44.getProfileStatus("auditSigning").algorithm, alg128s);
      adapter44.dispose();

      const adapter65 = new InMemoryPqcCryptoAdapter({ mode: "hybrid" });
      const alg65 = adapter65.getProfileStatus("tokenSigning").algorithm;
      assert.equal(alg65.startsWith("ML-DSA-65+Ed25519"), true);
      await adapter65.rotateKey("tokenSigning");
      await adapter65.rotateKey("tokenSigning");
      assert.equal(adapter65.getProfileStatus("tokenSigning").algorithm, alg65);
      adapter65.dispose();

      // rotateKey("blindIndex") changes digest output
      const b1 = await hybrid.computeBlindIndex("blindIndex", "alice@example.com");
      assert.equal(b1.ok, true);
      const rotBlind = await hybrid.rotateKey("blindIndex");
      assert.equal(rotBlind.ok, true);
      const b2 = await hybrid.computeBlindIndex("blindIndex", "alice@example.com");
      assert.equal(b2.ok, true);
      assert.notEqual(b1.value, b2.value);

      // reEncryptIfStale: fails on bad AAD even on active key, no-op on valid active key, rotates after rotateKey
      const pt = Buffer.from("sensitive-row", "utf8");
      const goodAad = Buffer.from("row:1", "utf8");
      const badAad = Buffer.from("row:2", "utf8");
      const enc = await hybrid.encryptEnvelope("fieldEncryption", pt, goodAad);
      assert.equal(enc.ok, true);
      const badReEnc = await hybrid.reEncryptIfStale("fieldEncryption", enc.value, badAad);
      assert.equal(badReEnc.ok, false);

      const sameKeyReEnc = await hybrid.reEncryptIfStale("fieldEncryption", enc.value, goodAad);
      assert.equal(sameKeyReEnc.ok, true);
      assert.equal(sameKeyReEnc.value.rotated, false);

      await hybrid.rotateKey("fieldEncryption");
      const rotatedReEnc = await hybrid.reEncryptIfStale("fieldEncryption", enc.value, goodAad);
      assert.equal(rotatedReEnc.ok, true);
      assert.equal(rotatedReEnc.value.rotated, true);
      const dec = await hybrid.decryptEnvelope(
        "fieldEncryption",
        rotatedReEnc.value.envelope,
        goodAad,
      );
      assert.equal(dec.ok, true);
      assert.deepEqual(Buffer.from(dec.value), pt);

      // selfTest full coverage
      const st = await hybrid.selfTest();
      assert.equal(st.ok, true);

      // Cached decryptEnvelope p95 <= 0.3ms SLA
      const slaEnc = await hybrid.encryptEnvelope("fieldEncryption", pt, goodAad);
      assert.equal(slaEnc.ok, true);
      // Warm up DEK cache and JIT
      for (let i = 0; i < 20; i += 1) {
        // oxlint-disable-next-line no-await-in-loop
        const warm = await hybrid.decryptEnvelope("fieldEncryption", slaEnc.value, goodAad);
        assert.equal(warm.ok, true);
      }
      const samples: number[] = [];
      for (let i = 0; i < 100; i += 1) {
        const t0 = performance.now();
        // oxlint-disable-next-line no-await-in-loop
        const res = await hybrid.decryptEnvelope("fieldEncryption", slaEnc.value, goodAad);
        samples.push(performance.now() - t0);
        assert.equal(res.ok, true);
      }
      samples.sort((l, r) => l - r);
      const p95 = samples[94] ?? Number.POSITIVE_INFINITY;
      assert.ok(p95 <= 0.3, `Expected p95 cached decrypt <= 0.3ms, got ${p95.toFixed(4)}ms`);

      hybrid.dispose();
    });
  });

  void describe("BlindIndexEngine", () => {
    void it("normalizes Unicode (NFC/NFKC), separates contexts, rejects empty keys, and verifies via timingSafeEqual", () => {
      const key = randomBytes(32);

      // NFC equivalence: precomposed "é" vs decomposed "e\u0301"
      const nfc1 = BlindIndexEngine.compute(key, "Café");
      const nfc2 = BlindIndexEngine.compute(key, "cafe\u0301");
      assert.equal(nfc1, nfc2);

      // NFKC compatibility equivalence: ligature "ﬁ" vs "fi"
      const nfkc1 = BlindIndexEngine.compute(key, "ﬁle", { normalization: "NFKC" });
      const nfkc2 = BlindIndexEngine.compute(key, "FILE", { normalization: "NFKC" });
      assert.equal(nfkc1, nfkc2);
      assert.notEqual(
        BlindIndexEngine.compute(key, "ﬁle", { normalization: "NFC" }),
        BlindIndexEngine.compute(key, "file", { normalization: "NFC" }),
      );

      // Context domain separation
      const ctxA = BlindIndexEngine.compute(key, "alice@example.com", { context: "users.email" });
      const ctxB = BlindIndexEngine.compute(key, "alice@example.com", { context: "audit.email" });
      const ctxNone = BlindIndexEngine.compute(key, "alice@example.com");
      assert.notEqual(ctxA, ctxB);
      assert.notEqual(ctxA, ctxNone);

      // Empty-key rejection
      assert.throws(() => BlindIndexEngine.compute(new Uint8Array(0), "x"), /must not be empty/);
      assert.throws(
        () => BlindIndexEngine.verify(new Uint8Array(0), "x", nfc1),
        /must not be empty/,
      );

      // verify()
      assert.equal(BlindIndexEngine.verify(key, "CAFE\u0301", nfc1), true);
      assert.equal(BlindIndexEngine.verify(key, "other", nfc1), false);
      assert.equal(BlindIndexEngine.verify(key, "Café", "not-a-hex-digest"), false);
    });
  });

  void describe("PqcTokenCodec", () => {
    void it("handles JOSE & opaque fallback, rejects alg:none & tampering, enforces nbf/iss/aud/clockSkewSec, revocation, hashed opaque keys, forceOpaque fail-closed, and strict opaque claims validation", async () => {
      const clock = new DeterministicClock(1_700_000_100_000, 0);
      const cache = new InMemoryCacheAdapter(clock);
      const crypto = new InMemoryPqcCryptoAdapter();
      let externalRevokedJti = "";

      const codec = new PqcTokenCodec({
        crypto,
        cache,
        clock,
        clockSkewSec: 30,
        expectedIssuer: "https://auth.voloux.test",
        expectedAudience: "api.voloux.test",
        opaqueFallbackThresholdBytes: 5500,
        isRevoked: (claims) => claims.jti === externalRevokedJti,
      });

      // 1. JOSE round-trip
      const issued = await codec.issue(makeClaims());
      assert.equal(issued.ok, true);
      assert.equal(issued.value.format, "jose-ml-dsa");
      const verified = await codec.verify(issued.value.token);
      assert.equal(verified.ok, true);
      assert.equal(verified.value.sub, "user-1");

      // alg: "none" and header tamper rejected
      const [, payloadSeg, sigSeg] = issued.value.token.split(".");
      assert.ok(payloadSeg !== undefined && sigSeg !== undefined);
      const noneHeader = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString(
        "base64url",
      );
      const noneRes = await codec.verify(`${noneHeader}.${payloadSeg}.${sigSeg}`);
      assert.equal(noneRes.ok, false);
      assert.equal(noneRes.error.code, "INVALID_TOKEN_ALGORITHM");

      const tamperedHeader = Buffer.from(
        JSON.stringify({ alg: issued.value.algorithm, typ: "JWT", kid: "other-kid" }),
      ).toString("base64url");
      const tamperRes = await codec.verify(`${tamperedHeader}.${payloadSeg}.${sigSeg}`);
      assert.equal(tamperRes.ok, false);
      assert.equal(tamperRes.error.code, "INVALID_TOKEN_SIGNATURE");

      // External isRevoked callback
      externalRevokedJti = "jti-1";
      const extRevoked = await codec.verify(issued.value.token);
      assert.equal(extRevoked.ok, false);
      assert.equal(extRevoked.error.code, "TOKEN_REVOKED");
      externalRevokedJti = "";

      // codec.revoke(jti)
      await codec.revoke("jti-1");
      const jtiRevoked = await codec.verify(issued.value.token);
      assert.equal(jtiRevoked.ok, false);
      assert.equal(jtiRevoked.error.code, "TOKEN_REVOKED");

      // 2. nbf / iss / aud / clockSkewSec enforcement
      const futureNbf = await codec.issue(makeClaims({ jti: "jti-nbf", nbf: 1_700_000_200 }));
      assert.equal(futureNbf.ok, true);
      const early = await codec.verify(futureNbf.value.token, 1_700_000_150);
      assert.equal(early.ok, false);
      assert.equal(early.error.code, "TOKEN_NOT_YET_VALID");
      // Within 30s clockSkewSec (170 + 30 >= 200) succeeds
      const withinSkew = await codec.verify(futureNbf.value.token, 1_700_000_170);
      assert.equal(withinSkew.ok, true);

      const badIss = await codec.issue(makeClaims({ jti: "jti-iss", iss: "https://wrong.test" }));
      assert.equal(badIss.ok, true);
      const badIssRes = await codec.verify(badIss.value.token);
      assert.equal(badIssRes.ok, false);
      assert.equal(badIssRes.error.code, "INVALID_TOKEN_ISSUER");

      const badAud = await codec.issue(makeClaims({ jti: "jti-aud", aud: "other.voloux.test" }));
      assert.equal(badAud.ok, true);
      const badAudRes = await codec.verify(badAud.value.token);
      assert.equal(badAudRes.ok, false);
      assert.equal(badAudRes.error.code, "INVALID_TOKEN_AUDIENCE");

      // 3. Opaque fallback when exceeding threshold + hashed cache key + strict #isClaims on opaque path
      const largeClaims = makeClaims({ jti: "jti-opaque", custom: { padding: "x".repeat(6000) } });
      const opaque = await codec.issue(largeClaims);
      assert.equal(opaque.ok, true);
      assert.equal(opaque.value.format, "opaque-reference");
      assert.equal(opaque.value.token.startsWith("vopq_"), true);

      // Cache stores hashed key, NOT raw handle
      const rawLookup = await cache.get(`opaque-token:${opaque.value.token}`);
      assert.equal(rawLookup.ok, true);
      assert.equal(rawLookup.value, null);
      const hashedKey = `opaque-token:${createHash("sha256").update(opaque.value.token, "utf8").digest("hex")}`;
      const hashedLookup = await cache.get(hashedKey);
      assert.equal(hashedLookup.ok, true);
      assert.notEqual(hashedLookup.value, null);

      const verifiedOpaque = await codec.verify(opaque.value.token);
      assert.equal(verifiedOpaque.ok, true);

      // Tamper cached claims into malformed shape -> strict #isClaims rejects on opaque path
      await cache.set(hashedKey, {
        sub: "",
        tenantId: "tenant-1",
        scopes: [],
        roles: [],
        iat: 1,
        exp: 2,
      });
      const badOpaqueClaims = await codec.verify(opaque.value.token);
      assert.equal(badOpaqueClaims.ok, false);
      assert.equal(badOpaqueClaims.error.code, "INVALID_TOKEN_CLAIMS");

      await codec.revoke(opaque.value.token);
      const revokedOpaque = await codec.verify(opaque.value.token);
      assert.equal(revokedOpaque.ok, false);
      assert.equal(revokedOpaque.error.code, "TOKEN_REVOKED");

      // 4. forceOpaque: true fails closed without cache adapter
      const noCacheCodec = new PqcTokenCodec({ crypto, clock });
      const failClosed = await noCacheCodec.issue(makeClaims({ jti: "jti-fc" }), {
        forceOpaque: true,
      });
      assert.equal(failClosed.ok, false);
      assert.equal(failClosed.error.code, "OPAQUE_TOKEN_STORE_UNAVAILABLE");

      crypto.dispose();
    });
  });

  void describe("PqcRuntimeInspector", () => {
    void it("memoizes inspect() and enforces hybrid-first keyExchangeGroups and forbids legacy ecdhCurve", () => {
      const first = PqcRuntimeInspector.inspect();
      const second = PqcRuntimeInspector.inspect();
      assert.equal(first, second);
      assert.equal(Object.isFrozen(first), true);

      const refreshed = PqcRuntimeInspector.inspect({ refresh: true });
      assert.notEqual(refreshed, first);
      assert.deepEqual(refreshed, first);

      assert.deepEqual(
        PqcRuntimeInspector.validateTlsPolicy(
          { minVersion: "TLSv1.3", keyExchangeGroups: ["X25519MLKEM768", "X25519"] },
          { requireExplicitMinVersion: true },
        ),
        [],
      );

      // Classical group listed before hybrid group MUST be rejected
      const badOrder = PqcRuntimeInspector.validateTlsPolicy({
        minVersion: "TLSv1.3",
        keyExchangeGroups: ["X25519", "X25519MLKEM768"],
      });
      assert.equal(badOrder.length, 1);
      assert.equal(badOrder[0]?.includes("RFC 10024 hybrid key agreement first"), true);

      // Legacy ecdhCurve and missing/downgraded minVersion rejected
      const badPolicy = PqcRuntimeInspector.validateTlsPolicy(
        { ecdhCurve: "X25519" },
        { requireExplicitMinVersion: true },
      );
      assert.equal(badPolicy.length, 2);
      assert.ok(badPolicy.some((e) => e.includes("ecdhCurve")));
      assert.ok(badPolicy.some((e) => e.includes("TLSv1.3")));
    });
  });
});
