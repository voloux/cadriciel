import { randomBytes } from "node:crypto";

import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

import type { CryptoProviderPort, KeyValueCachePort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { PqcTokenClaims } from "../types/pqc_token_claims.js";
import type { PqcTokenIssueResult } from "../types/pqc_token_issue_result.js";

export class PqcTokenCodec {
  static readonly #OPAQUE_PREFIX = "vopq_";
  readonly #crypto: CryptoProviderPort;
  readonly #cache?: KeyValueCachePort;
  readonly #profile: string;
  readonly #opaqueThresholdBytes: number;

  constructor(options: {
    readonly crypto: CryptoProviderPort;
    readonly cache?: KeyValueCachePort;
    readonly profile?: string;
    readonly opaqueFallbackThresholdBytes?: number;
  }) {
    this.#crypto = options.crypto;
    if (options.cache !== undefined) {
      this.#cache = options.cache;
    }
    this.#profile = options.profile ?? "tokenSigning";
    this.#opaqueThresholdBytes = options.opaqueFallbackThresholdBytes ?? 4096;
  }

  async issue(
    claims: PqcTokenClaims,
    options: { readonly forceOpaque?: boolean } = {},
  ): Promise<Result<PqcTokenIssueResult, PlatformFault>> {
    const status = this.#crypto.getProfileStatus(this.#profile);
    const header = { alg: status.algorithm, typ: "JWT", kid: status.activeKeyId, rfc: "RFC9964" };
    const encodedHeader = Buffer.from(JSON.stringify(header), "utf8").toString("base64url");
    const encodedPayload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signed = await this.#crypto.sign(this.#profile, Buffer.from(signingInput, "utf8"));
    if (!signed.ok) {
      return err(signed.error);
    }
    const encodedSig = Buffer.from(signed.value.signature).toString("base64url");
    const jwt = `${signingInput}.${encodedSig}`;
    const byteLength = Buffer.byteLength(jwt, "utf8");

    if (
      (options.forceOpaque === true || byteLength > this.#opaqueThresholdBytes) &&
      this.#cache !== undefined
    ) {
      const opaqueHandle = `${PqcTokenCodec.#OPAQUE_PREFIX}${randomBytes(24).toString("base64url")}`;
      const ttlMs = Math.max(1000, (claims.exp - claims.iat) * 1000);
      const stored = await this.#cache.set(`opaque-token:${opaqueHandle}`, claims, { ttlMs });
      if (!stored.ok) {
        return err(stored.error);
      }
      return ok({
        token: opaqueHandle,
        format: "opaque-reference",
        algorithm: signed.value.algorithm,
        keyId: signed.value.keyId,
        byteLength: Buffer.byteLength(opaqueHandle, "utf8"),
      });
    }

    return ok({
      token: jwt,
      format: "jose-ml-dsa",
      algorithm: signed.value.algorithm,
      keyId: signed.value.keyId,
      byteLength,
    });
  }

  async verify(
    token: string,
    nowSec = Math.floor(Date.now() / 1000),
  ): Promise<Result<PqcTokenClaims, PlatformFault>> {
    if (token.startsWith(PqcTokenCodec.#OPAQUE_PREFIX)) {
      if (this.#cache === undefined) {
        return err(
          authorizationFault(
            "OPAQUE_TOKEN_STORE_UNAVAILABLE",
            "Opaque reference token cannot be resolved without a cache adapter.",
          ),
        );
      }
      const cached = await this.#cache.get<PqcTokenClaims>(`opaque-token:${token}`);
      if (!cached.ok) {
        return err(cached.error);
      }
      if (cached.value === null) {
        return err(
          authorizationFault("INVALID_TOKEN", "Opaque reference token expired or unknown."),
        );
      }
      if (cached.value.exp <= nowSec) {
        return err(authorizationFault("TOKEN_EXPIRED", "Opaque reference token has expired."));
      }
      return ok(cached.value);
    }

    const parts = token.split(".");
    if (parts.length !== 3) {
      return err(authorizationFault("MALFORMED_TOKEN", "Token must have three JWS segments."));
    }
    const [encodedHeader, encodedPayload, encodedSig] = parts;
    if (encodedHeader === undefined || encodedPayload === undefined || encodedSig === undefined) {
      return err(authorizationFault("MALFORMED_TOKEN", "Token segments are incomplete."));
    }

    let headerObj: unknown;
    let payloadObj: unknown;
    try {
      headerObj = JSON.parse(Buffer.from(encodedHeader, "base64url").toString("utf8"));
      payloadObj = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    } catch {
      return err(authorizationFault("MALFORMED_TOKEN", "Failed to decode token JSON."));
    }

    const keyId =
      typeof headerObj === "object" &&
      headerObj !== null &&
      "kid" in headerObj &&
      typeof headerObj.kid === "string"
        ? headerObj.kid
        : undefined;

    const sigBytes = Buffer.from(encodedSig, "base64url");
    const signingInput = Buffer.from(`${encodedHeader}.${encodedPayload}`, "utf8");
    const verified = await this.#crypto.verify(this.#profile, signingInput, sigBytes, keyId);
    if (!verified.ok) {
      return err(verified.error);
    }
    if (!verified.value) {
      return err(
        authorizationFault("INVALID_TOKEN_SIGNATURE", "Token signature verification failed."),
      );
    }

    if (!PqcTokenCodec.#isClaims(payloadObj)) {
      return err(authorizationFault("INVALID_TOKEN_CLAIMS", "Token claims are malformed."));
    }
    if (payloadObj.exp <= nowSec) {
      return err(authorizationFault("TOKEN_EXPIRED", "Token has expired."));
    }
    return ok(payloadObj);
  }

  static #isClaims(value: unknown): value is PqcTokenClaims {
    if (typeof value !== "object" || value === null) {
      return false;
    }
    return (
      "sub" in value &&
      typeof value.sub === "string" &&
      "tenantId" in value &&
      typeof value.tenantId === "string" &&
      "scopes" in value &&
      Array.isArray(value.scopes) &&
      "roles" in value &&
      Array.isArray(value.roles) &&
      "iat" in value &&
      typeof value.iat === "number" &&
      "exp" in value &&
      typeof value.exp === "number"
    );
  }
}
