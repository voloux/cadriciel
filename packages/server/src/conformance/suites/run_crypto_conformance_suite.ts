import { randomUUID } from "node:crypto";

import { PqcTokenCodec } from "../../crypto/index.js";

import type { CryptoProviderPort, KeyValueCachePort } from "../../ports/index.js";
import type { ConformanceCaseResult } from "../types/conformance_case_result.js";
import type { ConformanceSuiteOptions } from "../types/conformance_suite_options.js";
import type { ConformanceSuiteResult } from "../types/conformance_suite_result.js";

export async function runCryptoConformanceSuite(
  crypto: CryptoProviderPort,
  cache?: KeyValueCachePort,
  options?: ConformanceSuiteOptions,
): Promise<ConformanceSuiteResult> {
  const cases: ConformanceCaseResult[] = [];
  const cleanup = options?.cleanup ?? true;
  const runNonce = randomUUID().slice(0, 8);
  const rawPrefix = options?.namespacePrefix?.trim();
  const prefix = rawPrefix !== undefined && rawPrefix.length > 0 ? rawPrefix : "conf";
  const nowSec = Math.floor((options?.clock?.nowMs() ?? Date.now()) / 1000);
  const opaqueTokensToCleanup: string[] = [];

  const shouldRun = (caseName: string): boolean => {
    if (options?.filter === undefined) {
      return true;
    }
    if (typeof options.filter === "function") {
      return options.filter(caseName);
    }
    return options.filter.includes(caseName);
  };

  const runCase = async (
    name: string,
    fn: () => Promise<{ readonly passed: boolean; readonly detail?: string | undefined }>,
  ): Promise<void> => {
    if (!shouldRun(name)) {
      return;
    }
    try {
      const outcome = await fn();
      cases.push({
        name,
        passed: outcome.passed,
        ...(outcome.detail === undefined ? {} : { detail: outcome.detail }),
      });
    } catch (error) {
      cases.push({
        name,
        passed: false,
        detail: `Uncaught error: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  };

  const codec = new PqcTokenCodec({
    crypto,
    ...(cache === undefined ? {} : { cache }),
    ...(options?.clock === undefined ? {} : { clock: options.clock }),
    opaqueFallbackThresholdBytes: 10_000,
    opaquePrefix: `${prefix}_vopq_`,
    hashOpaqueCacheKey: false,
  });

  try {
    // 1. Self-test
    await runCase("crypto-self-test", async () => {
      const selfRes = await crypto.selfTest();
      return {
        passed: selfRes.ok,
        ...(selfRes.ok
          ? {}
          : {
              detail: `crypto.selfTest() failed: ${selfRes.error.code} (${selfRes.error.message})`,
            }),
      };
    });

    // 2. Envelope round-trip + zero-downtime key rotation & re-encryption
    await runCase("envelope-encryption-and-zero-downtime-rotation", async () => {
      const rawText = `DE89370400440532013000:${runNonce}`;
      const plaintext = Buffer.from(rawText, "utf8");
      const enc1 = await crypto.encryptEnvelope("fieldEncryption", plaintext);
      const rotated = await crypto.rotateKey("fieldEncryption");
      const decAfterRotate = enc1.ok
        ? await crypto.decryptEnvelope("fieldEncryption", enc1.value)
        : null;
      const reEncrypted = enc1.ok
        ? await crypto.reEncryptIfStale("fieldEncryption", enc1.value)
        : null;
      const decAfterReEncrypt =
        reEncrypted?.ok === true
          ? await crypto.decryptEnvelope("fieldEncryption", reEncrypted.value.envelope)
          : null;

      const dec1Match =
        decAfterRotate !== null &&
        decAfterRotate.ok &&
        Buffer.from(decAfterRotate.value).toString("utf8") === rawText;
      const dec2Match =
        decAfterReEncrypt !== null &&
        decAfterReEncrypt.ok &&
        Buffer.from(decAfterReEncrypt.value).toString("utf8") === rawText;

      const passed =
        enc1.ok &&
        rotated.ok &&
        dec1Match &&
        reEncrypted !== null &&
        reEncrypted.ok &&
        reEncrypted.value.rotated &&
        dec2Match;

      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `enc1Ok=${String(enc1.ok)}, rotatedOk=${String(rotated.ok)}, decAfterRotateMatch=${String(dec1Match)}, reEncryptedRotated=${String(reEncrypted?.ok === true && reEncrypted.value.rotated)}, decAfterReEncryptMatch=${String(dec2Match)}`,
            }),
      };
    });

    // 3. Envelope AAD mismatch rejection
    await runCase("envelope-aad-mismatch-rejection", async () => {
      const secretPayload = `aad-secret-${runNonce}`;
      const plaintext = Buffer.from(secretPayload, "utf8");
      const aadExpected = Buffer.from(`${prefix}:tenant-a:${runNonce}`, "utf8");
      const aadWrong = Buffer.from(`${prefix}:tenant-b:${runNonce}`, "utf8");

      const encrypted = await crypto.encryptEnvelope("fieldEncryption", plaintext, aadExpected);
      if (!encrypted.ok) {
        return {
          passed: false,
          detail: `encryptEnvelope with AAD failed: ${encrypted.error.code} (${encrypted.error.message})`,
        };
      }
      const goodDecrypt = await crypto.decryptEnvelope(
        "fieldEncryption",
        encrypted.value,
        aadExpected,
      );
      const badDecrypt = await crypto.decryptEnvelope("fieldEncryption", encrypted.value, aadWrong);
      const goodMatch =
        goodDecrypt.ok && Buffer.from(goodDecrypt.value).toString("utf8") === secretPayload;
      const passed = goodMatch && !badDecrypt.ok;
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `goodDecryptMatch=${String(goodMatch)}, wrongAadRejected=${String(!badDecrypt.ok)}`,
            }),
      };
    });

    // 4. RFC 9964 ML-DSA token sign, verify, and deterministic bit-flip tamper rejection
    await runCase("rfc9964-token-verify-and-tamper-rejection", async () => {
      const issued = await codec.issue(
        {
          sub: `usr-${runNonce}`,
          tenantId: `${prefix}-tenant-1`,
          scopes: ["users:read"],
          roles: ["admin"],
          iat: nowSec,
          exp: nowSec + 300,
        },
        { nowSec },
      );
      if (!issued.ok) {
        return {
          passed: false,
          detail: `Token issuance failed: ${issued.error.code} (${issued.error.message})`,
        };
      }
      if (issued.value.format === "opaque-reference") {
        opaqueTokensToCleanup.push(issued.value.token);
      }

      const validVerify = await codec.verify(issued.value.token, nowSec);
      const parts = issued.value.token.split(".");
      let tamperedToken: string;
      if (
        parts.length === 3 &&
        parts[0] !== undefined &&
        parts[1] !== undefined &&
        parts[2] !== undefined
      ) {
        const sigBytes = Buffer.from(parts[2], "base64url");
        const flipped = Buffer.from(sigBytes);
        if (flipped.length > 0) {
          flipped[0] = 255 - (flipped[0] ?? 0);
        }
        tamperedToken = `${parts[0]}.${parts[1]}.${flipped.toString("base64url")}`;
      } else {
        tamperedToken = `${issued.value.token}_tampered`;
      }
      const tamperedVerify = await codec.verify(tamperedToken, nowSec);

      const passed =
        validVerify.ok && validVerify.value.sub === `usr-${runNonce}` && !tamperedVerify.ok;
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: `validVerifyOk=${String(validVerify.ok)}${validVerify.ok ? ` (sub=${validVerify.value.sub})` : ` (${validVerify.error.code})`}, tamperedRejected=${String(!tamperedVerify.ok)}`,
            }),
      };
    });

    // 5. Expired token rejection
    await runCase("rfc9964-expired-token-rejection", async () => {
      const issued = await codec.issue(
        {
          sub: `usr-exp-${runNonce}`,
          tenantId: `${prefix}-tenant-1`,
          scopes: ["users:read"],
          roles: ["member"],
          iat: nowSec,
          exp: nowSec + 60,
        },
        { nowSec },
      );
      if (!issued.ok) {
        return {
          passed: false,
          detail: `Token issuance failed: ${issued.error.code} (${issued.error.message})`,
        };
      }
      if (issued.value.format === "opaque-reference") {
        opaqueTokensToCleanup.push(issued.value.token);
      }

      const expiredVerify = await codec.verify(issued.value.token, nowSec + 120);
      const passed = !expiredVerify.ok && expiredVerify.error.code === "TOKEN_EXPIRED";
      return {
        passed,
        ...(passed
          ? {}
          : {
              detail: expiredVerify.ok
                ? "Expected TOKEN_EXPIRED when verifying past exp, but verification succeeded."
                : `Expected TOKEN_EXPIRED, received ${expiredVerify.error.code}: ${expiredVerify.error.message}`,
            }),
      };
    });
  } finally {
    if (cleanup && cache !== undefined && opaqueTokensToCleanup.length > 0) {
      await Promise.allSettled(
        opaqueTokensToCleanup.map(async (token) => cache.delete(`opaque-token:${token}`)),
      );
    }
  }

  return { suite: "crypto-conformance", passed: cases.every((item) => item.passed), cases };
}
