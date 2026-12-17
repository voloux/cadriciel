import { PqcTokenCodec } from "../../crypto/index.js";

import type { CryptoProviderPort, KeyValueCachePort } from "../../ports/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runCryptoConformanceSuite(
  crypto: CryptoProviderPort,
  cache?: KeyValueCachePort,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];

  // 1. Self-test
  const selfRes = await crypto.selfTest();
  cases.push({ name: "crypto-self-test", passed: selfRes.ok });

  // 2. Envelope round-trip + zero-downtime key rotation & re-encryption
  const plaintext = Buffer.from("DE89370400440532013000", "utf8");
  const enc1 = await crypto.encryptEnvelope("fieldEncryption", plaintext);
  const rotated = await crypto.rotateKey("fieldEncryption");
  const decAfterRotate = enc1.ok
    ? await crypto.decryptEnvelope("fieldEncryption", enc1.value)
    : null;
  const reEncrypted = enc1.ok ? await crypto.reEncryptIfStale("fieldEncryption", enc1.value) : null;
  const decAfterReEncrypt =
    reEncrypted?.ok === true
      ? await crypto.decryptEnvelope("fieldEncryption", reEncrypted.value.envelope)
      : null;

  cases.push({
    name: "envelope-encryption-and-zero-downtime-rotation",
    passed:
      enc1.ok &&
      rotated.ok &&
      decAfterRotate !== null &&
      decAfterRotate.ok &&
      Buffer.from(decAfterRotate.value).toString("utf8") === "DE89370400440532013000" &&
      reEncrypted !== null &&
      reEncrypted.ok &&
      reEncrypted.value.rotated &&
      decAfterReEncrypt !== null &&
      decAfterReEncrypt.ok &&
      Buffer.from(decAfterReEncrypt.value).toString("utf8") === "DE89370400440532013000",
  });

  // 3. RFC 9964 ML-DSA token sign, verify, and tamper rejection
  const codec = new PqcTokenCodec({
    crypto,
    ...(cache === undefined ? {} : { cache }),
    opaqueFallbackThresholdBytes: 10_000,
  });
  const nowSec = Math.floor(Date.now() / 1000);
  const issued = await codec.issue({
    sub: "usr-1",
    tenantId: "tenant-1",
    scopes: ["users:read"],
    roles: ["admin"],
    iat: nowSec,
    exp: nowSec + 300,
  });
  const validVerify = issued.ok ? await codec.verify(issued.value.token, nowSec) : null;
  const tamperedToken = issued.ok ? `${issued.value.token.slice(0, -4)}AAAA` : "bad.token.sig";
  const tamperedVerify = await codec.verify(tamperedToken, nowSec);
  cases.push({
    name: "rfc9964-token-verify-and-tamper-rejection",
    passed:
      issued.ok &&
      validVerify !== null &&
      validVerify.ok &&
      validVerify.value.sub === "usr-1" &&
      !tamperedVerify.ok,
  });

  return { suite: "crypto-conformance", passed: cases.every((item) => item.passed), cases };
}
