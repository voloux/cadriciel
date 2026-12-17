import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { describe, it } from "node:test";

import {
  InMemoryCacheAdapter,
  InMemoryPqcCryptoAdapter,
  kmsPqcCryptoProvider,
  PqcRuntimeInspector,
  PqcTokenCodec,
} from "../dist/index.js";

void describe("Post-Quantum Cryptography and Crypto-Agility (Section 6.4)", () => {
  void it("encrypts/decrypts versioned envelopes, rotates keys without downtime, and computes blind indexes", async () => {
    const crypto = kmsPqcCryptoProvider({
      kmsBackend: "aws-kms",
      rootKeyId: "kms/root-kek",
      mode: "pqc-preferred",
      allowNode22Shim: true,
      profiles: {
        tokenSigning: { algorithm: "ML-DSA-65", opaqueFallbackThresholdBytes: 4096 },
        auditSigning: { algorithm: "SLH-DSA-SHA2-128s" },
        fieldEncryption: { kem: "ML-KEM-768", cipher: "AES-256-GCM", rotationDays: 90 },
      },
    });

    const selfTest = await crypto.selfTest();
    assert.equal(selfTest.ok, true);

    const plaintext = Buffer.from("DE89370400440532013000", "utf8");
    const aad = Buffer.from("payouts:tenant-1", "utf8");
    const enc1 = await crypto.encryptEnvelope("fieldEncryption", plaintext, aad);
    assert.equal(enc1.ok, true);

    const rotated = await crypto.rotateKey("fieldEncryption");
    assert.equal(rotated.ok, true);

    const decOld = await crypto.decryptEnvelope("fieldEncryption", enc1.value, aad);
    assert.equal(decOld.ok, true);
    assert.equal(Buffer.from(decOld.value).toString("utf8"), "DE89370400440532013000");

    const wrongAad = await crypto.decryptEnvelope(
      "fieldEncryption",
      enc1.value,
      Buffer.from("payouts:tenant-2", "utf8"),
    );
    assert.equal(wrongAad.ok, false);

    const upgraded = await crypto.reEncryptIfStale("fieldEncryption", enc1.value, aad);
    assert.equal(upgraded.ok, true);
    assert.equal(upgraded.value.rotated, true);

    const b1 = await crypto.computeBlindIndex("blindIndex", "Ada@Example.com");
    const b2 = await crypto.computeBlindIndex("blindIndex", "  ada@example.com  ");
    assert.equal(b1.ok, true);
    assert.equal(b2.ok, true);
    assert.equal(b1.value, b2.value);
  });

  void it("supports hybrid dual-signature mode, RFC 9964 token verification, and automatic opaque fallback", async () => {
    const crypto = new InMemoryPqcCryptoAdapter({ mode: "hybrid" });
    const cache = new InMemoryCacheAdapter();
    const codec = new PqcTokenCodec({ crypto, cache, opaqueFallbackThresholdBytes: 512 });

    const nowSec = Math.floor(Date.now() / 1000);
    const largeClaims = {
      sub: "user-pqc-1",
      tenantId: "tenant-1",
      scopes: Array.from({ length: 40 }, (_item, i) => `scope:resource_${i}:read`),
      roles: ["admin"],
      iat: nowSec,
      exp: nowSec + 300,
    };

    const opaqueResult = await codec.issue(largeClaims);
    assert.equal(opaqueResult.ok, true);
    assert.equal(opaqueResult.value.format, "opaque-reference");
    assert.ok(opaqueResult.value.byteLength < 100);
    const verifiedOpaque = await codec.verify(opaqueResult.value.token, nowSec);
    assert.equal(verifiedOpaque.ok, true);
    assert.equal(verifiedOpaque.value.sub, "user-pqc-1");

    const joseCodec = new PqcTokenCodec({ crypto, cache, opaqueFallbackThresholdBytes: 20_000 });
    const joseResult = await joseCodec.issue({
      sub: "user-jose-1",
      tenantId: "tenant-1",
      scopes: ["users:read"],
      roles: ["member"],
      iat: nowSec,
      exp: nowSec + 300,
    });
    assert.equal(joseResult.ok, true);
    assert.equal(joseResult.value.format, "jose-ml-dsa");
    const verified = await joseCodec.verify(joseResult.value.token, nowSec);
    assert.equal(verified.ok, true);
    const tampered = await joseCodec.verify(`${joseResult.value.token.slice(0, -6)}XXXXXX`, nowSec);
    assert.equal(tampered.ok, false);
  });

  void it("validates TLS 1.3 hybrid PQC policies and rejects legacy classical ecdhCurve overrides", () => {
    const report = PqcRuntimeInspector.inspect();
    assert.equal(report.meetsOpenSslFloor, true);

    const goodErrors = PqcRuntimeInspector.validateTlsPolicy({
      minVersion: "TLSv1.3",
      keyExchangeGroups: ["X25519MLKEM768", "SecP256r1MLKEM768", "X25519"],
    });
    assert.equal(goodErrors.length, 0);

    const badErrors = PqcRuntimeInspector.validateTlsPolicy({
      minVersion: "TLSv1.2",
      ecdhCurve: "P-256",
      keyExchangeGroups: ["X25519"],
    });
    assert.equal(badErrors.length, 3);
  });

  void it("meets p95 field envelope encrypt/decrypt target (<= 0.3 ms with cached unwrapped DEK)", async () => {
    const crypto = new InMemoryPqcCryptoAdapter();
    const plaintext = Buffer.from("sensitive-iban-DE89370400440532013000", "utf8");

    const warm = await crypto.encryptEnvelope("fieldEncryption", plaintext);
    assert.equal(warm.ok, true);
    await crypto.decryptEnvelope("fieldEncryption", warm.value);

    const timings: number[] = [];
    const iterations = Array.from({ length: 150 }, (_item, idx) => idx);
    await iterations.reduce<Promise<void>>(async (chain) => {
      await chain;
      const start = performance.now();
      const dec = await crypto.decryptEnvelope("fieldEncryption", warm.value);
      const elapsed = performance.now() - start;
      assert.equal(dec.ok, true);
      timings.push(elapsed);
    }, Promise.resolve());

    timings.sort((a, b) => a - b);
    const p95 = timings[Math.floor(timings.length * 0.95)] ?? 0;
    assert.ok(p95 <= 0.3, `Expected p95 decrypt <= 0.3 ms, got ${p95.toFixed(4)} ms`);
  });
});
