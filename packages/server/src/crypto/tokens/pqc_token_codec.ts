import { createHash, randomBytes } from "node:crypto";

import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

import type { ClockPort } from "../../domain/index.js";
import type { CryptoProviderPort, KeyValueCachePort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { PqcTokenClaims } from "../types/pqc_token_claims.js";
import type { PqcTokenIssueResult } from "../types/pqc_token_issue_result.js";

export class PqcTokenCodec {
  static readonly #DEFAULT_OPAQUE_PREFIX = "vopq_";
  static readonly #DEFAULT_MAX_TOKEN_BYTES = 16_384;
  static readonly #MAX_SIGN_ATTEMPTS = 3;
  static readonly #BASE64URL_SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;
  static readonly #ALLOWED_TYPS = new Set<string>(["JWT", "at+jwt"]);
  static readonly #DEFAULT_PQC_ALG_PATTERN =
    /^(ML-DSA-(44|65|87)|SLH-DSA-SHA2-128[sf])(\+Ed25519)?(:node22-shim)?$/;

  readonly #crypto: CryptoProviderPort;
  readonly #cache?: KeyValueCachePort;
  readonly #profile: string;
  readonly #opaqueThresholdBytes: number;
  readonly #clockSkewSec: number;
  readonly #expectedIssuer: string | undefined;
  readonly #expectedAudience: string | undefined;
  readonly #maxTokenBytes: number;
  readonly #opaquePrefix: string;
  readonly #hashOpaqueCacheKey: boolean;
  readonly #allowedAlgorithms: ReadonlySet<string> | undefined;
  readonly #isRevoked:
    | ((claims: PqcTokenClaims, token: string) => Promise<boolean> | boolean)
    | undefined;
  readonly #clock: ClockPort | undefined;
  readonly #revokedTokenHashes = new Set<string>();
  readonly #revokedJtis = new Set<string>();

  constructor(options: {
    readonly crypto: CryptoProviderPort;
    readonly cache?: KeyValueCachePort | undefined;
    readonly profile?: string | undefined;
    readonly opaqueFallbackThresholdBytes?: number | undefined;
    readonly clockSkewSec?: number | undefined;
    readonly expectedIssuer?: string | undefined;
    readonly expectedAudience?: string | undefined;
    readonly maxTokenBytes?: number | undefined;
    readonly opaquePrefix?: string | undefined;
    readonly hashOpaqueCacheKey?: boolean | undefined;
    readonly allowedAlgorithms?: readonly string[] | undefined;
    readonly isRevoked?:
      | ((claims: PqcTokenClaims, token: string) => Promise<boolean> | boolean)
      | undefined;
    readonly clock?: ClockPort | undefined;
  }) {
    this.#crypto = options.crypto;
    if (options.cache !== undefined) {
      this.#cache = options.cache;
    }
    this.#profile = options.profile ?? "tokenSigning";
    this.#opaqueThresholdBytes = options.opaqueFallbackThresholdBytes ?? 4096;

    const rawSkew = options.clockSkewSec ?? 0;
    if (!Number.isFinite(rawSkew) || rawSkew < 0) {
      throw new RangeError("clockSkewSec must be a non-negative finite number.");
    }
    this.#clockSkewSec = rawSkew;

    this.#expectedIssuer = options.expectedIssuer;
    this.#expectedAudience = options.expectedAudience;

    const rawMaxBytes = options.maxTokenBytes ?? PqcTokenCodec.#DEFAULT_MAX_TOKEN_BYTES;
    if (!Number.isFinite(rawMaxBytes) || rawMaxBytes <= 0) {
      throw new RangeError("maxTokenBytes must be a positive finite number.");
    }
    this.#maxTokenBytes = Math.floor(rawMaxBytes);

    const prefix = options.opaquePrefix ?? PqcTokenCodec.#DEFAULT_OPAQUE_PREFIX;
    if (prefix.length === 0) {
      throw new RangeError("opaquePrefix must be a non-empty string.");
    }
    this.#opaquePrefix = prefix;
    this.#hashOpaqueCacheKey = options.hashOpaqueCacheKey ?? true;
    this.#allowedAlgorithms =
      options.allowedAlgorithms === undefined
        ? undefined
        : new Set(options.allowedAlgorithms.filter((alg) => alg.toLowerCase() !== "none"));
    this.#isRevoked = options.isRevoked;
    this.#clock = options.clock;
  }

  async issue(
    claims: PqcTokenClaims,
    options: { readonly forceOpaque?: boolean; readonly nowSec?: number } = {},
  ): Promise<Result<PqcTokenIssueResult, PlatformFault>> {
    if (!PqcTokenCodec.#isClaims(claims)) {
      return err(authorizationFault("INVALID_TOKEN_CLAIMS", "Token claims are malformed."));
    }

    if (options.forceOpaque === true) {
      if (this.#cache === undefined) {
        return err(
          authorizationFault(
            "OPAQUE_TOKEN_STORE_UNAVAILABLE",
            "Opaque reference token issuance requires a cache adapter.",
          ),
        );
      }
      const status = this.#crypto.getProfileStatus(this.#profile);
      return this.#issueOpaqueToken(claims, status.algorithm, status.activeKeyId, options.nowSec);
    }

    const encodedPayload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
    const signedJwt = await this.#signWithConsistentKeyId(
      encodedPayload,
      PqcTokenCodec.#MAX_SIGN_ATTEMPTS,
    );
    if (!signedJwt.ok) {
      return err(signedJwt.error);
    }

    const { jwt, algorithm: signedAlgorithm, keyId: signedKeyId } = signedJwt.value;
    const byteLength = Buffer.byteLength(jwt, "utf8");
    if (byteLength > this.#opaqueThresholdBytes && this.#cache !== undefined) {
      return this.#issueOpaqueToken(claims, signedAlgorithm, signedKeyId, options.nowSec);
    }

    return ok({
      token: jwt,
      format: "jose-ml-dsa",
      algorithm: signedAlgorithm,
      keyId: signedKeyId,
      byteLength,
    });
  }

  async revoke(tokenOrJti: string): Promise<void> {
    if (tokenOrJti.length === 0) {
      return;
    }
    const hash = PqcTokenCodec.#sha256Hex(tokenOrJti);
    this.#revokedTokenHashes.add(hash);

    if (tokenOrJti.startsWith(this.#opaquePrefix)) {
      if (this.#cache !== undefined) {
        await this.#cache.delete(this.#opaqueCacheKey(tokenOrJti));
        await this.#cache.set(`revoked-token:${hash}`, true);
      }
      return;
    }

    this.#revokedJtis.add(tokenOrJti);
    if (this.#cache !== undefined) {
      await this.#cache.set(`revoked-token:${hash}`, true);
      await this.#cache.set(`revoked-jti:${hash}`, true);
    }
  }

  async verify(token: string, nowSec?: number): Promise<Result<PqcTokenClaims, PlatformFault>> {
    const effectiveNowSec = nowSec ?? this.#nowSec();
    if (token.length === 0) {
      return err(authorizationFault("MALFORMED_TOKEN", "Token must not be empty."));
    }
    if (Buffer.byteLength(token, "utf8") > this.#maxTokenBytes) {
      return err(
        authorizationFault(
          "TOKEN_TOO_LARGE",
          `Token exceeds maximum allowed length of ${this.#maxTokenBytes} bytes.`,
        ),
      );
    }

    if (token.startsWith(this.#opaquePrefix)) {
      if (this.#cache === undefined) {
        return err(
          authorizationFault(
            "OPAQUE_TOKEN_STORE_UNAVAILABLE",
            "Opaque reference token cannot be resolved without a cache adapter.",
          ),
        );
      }
      const revoked = await this.#isTokenRevoked(token);
      if (!revoked.ok) {
        return err(revoked.error);
      }
      if (revoked.value) {
        return err(authorizationFault("TOKEN_REVOKED", "Opaque reference token has been revoked."));
      }
      const cached = await this.#cache.get(this.#opaqueCacheKey(token));
      if (!cached.ok) {
        return err(cached.error);
      }
      if (cached.value === null) {
        return err(
          authorizationFault("INVALID_TOKEN", "Opaque reference token expired or unknown."),
        );
      }
      return this.#validateVerifiedClaims(cached.value, token, effectiveNowSec);
    }

    const parts = token.split(".");
    if (parts.length !== 3) {
      return err(authorizationFault("MALFORMED_TOKEN", "Token must have three JWS segments."));
    }
    const [encodedHeader, encodedPayload, encodedSig] = parts;
    if (
      encodedHeader === undefined ||
      encodedPayload === undefined ||
      encodedSig === undefined ||
      encodedHeader.length === 0 ||
      encodedPayload.length === 0 ||
      encodedSig.length === 0 ||
      !PqcTokenCodec.#BASE64URL_SEGMENT_PATTERN.test(encodedHeader) ||
      !PqcTokenCodec.#BASE64URL_SEGMENT_PATTERN.test(encodedPayload) ||
      !PqcTokenCodec.#BASE64URL_SEGMENT_PATTERN.test(encodedSig)
    ) {
      return err(
        authorizationFault(
          "MALFORMED_TOKEN",
          "Token segments must be non-empty strict base64url strings.",
        ),
      );
    }

    let headerObj: unknown;
    let payloadObj: unknown;
    try {
      headerObj = JSON.parse(Buffer.from(encodedHeader, "base64url").toString("utf8"));
      payloadObj = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    } catch {
      return err(authorizationFault("MALFORMED_TOKEN", "Failed to decode token JSON."));
    }

    if (typeof headerObj !== "object" || headerObj === null || Array.isArray(headerObj)) {
      return err(authorizationFault("INVALID_TOKEN_HEADER", "Token header must be a JSON object."));
    }

    const typ = "typ" in headerObj ? headerObj.typ : undefined;
    if (typeof typ !== "string" || !PqcTokenCodec.#ALLOWED_TYPS.has(typ)) {
      return err(
        authorizationFault("INVALID_TOKEN_HEADER", 'Token header "typ" must be "JWT" or "at+jwt".'),
      );
    }

    const alg = "alg" in headerObj ? headerObj.alg : undefined;
    if (typeof alg !== "string" || !this.#isAllowedAlgorithm(alg)) {
      return err(
        authorizationFault(
          "INVALID_TOKEN_ALGORITHM",
          `Token header algorithm "${typeof alg === "string" ? alg : "missing"}" is not permitted.`,
        ),
      );
    }

    let keyId: string | undefined;
    if ("kid" in headerObj && headerObj.kid !== undefined) {
      if (typeof headerObj.kid !== "string" || headerObj.kid.length === 0) {
        return err(
          authorizationFault("INVALID_TOKEN_HEADER", 'Token header "kid" must be non-empty.'),
        );
      }
      keyId = headerObj.kid;
    }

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

    const revoked = await this.#isTokenRevoked(token);
    if (!revoked.ok) {
      return err(revoked.error);
    }
    if (revoked.value) {
      return err(authorizationFault("TOKEN_REVOKED", "Token has been revoked."));
    }

    return this.#validateVerifiedClaims(payloadObj, token, effectiveNowSec);
  }

  async #signWithConsistentKeyId(
    encodedPayload: string,
    remainingAttempts: number,
  ): Promise<
    Result<
      { readonly jwt: string; readonly algorithm: string; readonly keyId: string },
      PlatformFault
    >
  > {
    if (remainingAttempts <= 0) {
      return err(
        authorizationFault(
          "KEY_ROTATION_CONFLICT",
          "Signing key rotated repeatedly during token issuance; retry issuance.",
        ),
      );
    }
    const status = this.#crypto.getProfileStatus(this.#profile);
    const header = { alg: status.algorithm, typ: "JWT", kid: status.activeKeyId, rfc: "RFC9964" };
    const encodedHeader = Buffer.from(JSON.stringify(header), "utf8").toString("base64url");
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signed = await this.#crypto.sign(this.#profile, Buffer.from(signingInput, "utf8"));
    if (!signed.ok) {
      return err(signed.error);
    }
    if (signed.value.keyId === status.activeKeyId && signed.value.algorithm === status.algorithm) {
      const encodedSig = Buffer.from(signed.value.signature).toString("base64url");
      return ok({
        jwt: `${signingInput}.${encodedSig}`,
        algorithm: signed.value.algorithm,
        keyId: signed.value.keyId,
      });
    }
    return this.#signWithConsistentKeyId(encodedPayload, remainingAttempts - 1);
  }

  async #issueOpaqueToken(
    claims: PqcTokenClaims,
    algorithm: string,
    keyId: string,
    nowSecOverride?: number,
  ): Promise<Result<PqcTokenIssueResult, PlatformFault>> {
    if (this.#cache === undefined) {
      return err(
        authorizationFault(
          "OPAQUE_TOKEN_STORE_UNAVAILABLE",
          "Opaque reference token issuance requires a cache adapter.",
        ),
      );
    }
    const nowSec = nowSecOverride ?? this.#nowSec();
    const remainingSec = claims.exp - nowSec;
    if (remainingSec <= 0) {
      return err(
        authorizationFault(
          "TOKEN_EXPIRED",
          "Cannot issue an opaque reference token for already-expired claims.",
        ),
      );
    }
    const ttlMs = Math.max(1, Math.ceil(remainingSec * 1000));
    const opaqueHandle = `${this.#opaquePrefix}${randomBytes(24).toString("base64url")}`;
    const stored = await this.#cache.set(this.#opaqueCacheKey(opaqueHandle), claims, { ttlMs });
    if (!stored.ok) {
      return err(stored.error);
    }
    return ok({
      token: opaqueHandle,
      format: "opaque-reference",
      algorithm,
      keyId,
      byteLength: Buffer.byteLength(opaqueHandle, "utf8"),
    });
  }

  async #validateVerifiedClaims(
    payloadObj: unknown,
    token: string,
    effectiveNowSec: number,
  ): Promise<Result<PqcTokenClaims, PlatformFault>> {
    if (!PqcTokenCodec.#isClaims(payloadObj)) {
      return err(authorizationFault("INVALID_TOKEN_CLAIMS", "Token claims are malformed."));
    }
    if (payloadObj.exp + this.#clockSkewSec <= effectiveNowSec) {
      return err(authorizationFault("TOKEN_EXPIRED", "Token has expired."));
    }
    if (payloadObj.nbf !== undefined && effectiveNowSec + this.#clockSkewSec < payloadObj.nbf) {
      return err(authorizationFault("TOKEN_NOT_YET_VALID", "Token is not yet valid."));
    }
    if (this.#expectedIssuer !== undefined && payloadObj.iss !== this.#expectedIssuer) {
      return err(authorizationFault("INVALID_TOKEN_ISSUER", "Token issuer does not match."));
    }
    if (this.#expectedAudience !== undefined) {
      let audMatched = false;
      if (typeof payloadObj.aud === "string") {
        audMatched = payloadObj.aud === this.#expectedAudience;
      } else if (Array.isArray(payloadObj.aud)) {
        audMatched = payloadObj.aud.includes(this.#expectedAudience);
      }
      if (!audMatched) {
        return err(authorizationFault("INVALID_TOKEN_AUDIENCE", "Token audience does not match."));
      }
    }
    if (payloadObj.jti !== undefined) {
      const jtiRevoked = await this.#isJtiRevoked(payloadObj.jti);
      if (!jtiRevoked.ok) {
        return err(jtiRevoked.error);
      }
      if (jtiRevoked.value) {
        return err(authorizationFault("TOKEN_REVOKED", "Token JTI has been revoked."));
      }
    }
    if (this.#isRevoked !== undefined && (await this.#isRevoked(payloadObj, token))) {
      return err(authorizationFault("TOKEN_REVOKED", "Token has been revoked."));
    }
    return ok(payloadObj);
  }

  #isAllowedAlgorithm(alg: string): boolean {
    if (alg.length === 0 || alg.toLowerCase() === "none") {
      return false;
    }
    if (this.#allowedAlgorithms !== undefined) {
      return this.#allowedAlgorithms.has(alg);
    }
    const activeAlg = this.#crypto.getProfileStatus(this.#profile).algorithm;
    if (activeAlg !== "none" && alg === activeAlg) {
      return true;
    }
    return PqcTokenCodec.#DEFAULT_PQC_ALG_PATTERN.test(alg);
  }

  async #isTokenRevoked(token: string): Promise<Result<boolean, PlatformFault>> {
    const hash = PqcTokenCodec.#sha256Hex(token);
    if (this.#revokedTokenHashes.has(hash)) {
      return ok(true);
    }
    if (this.#cache !== undefined) {
      const cached = await this.#cache.get<boolean>(`revoked-token:${hash}`);
      if (!cached.ok) {
        return err(cached.error);
      }
      if (cached.value === true) {
        return ok(true);
      }
    }
    return ok(false);
  }

  async #isJtiRevoked(jti: string): Promise<Result<boolean, PlatformFault>> {
    if (this.#revokedJtis.has(jti)) {
      return ok(true);
    }
    if (this.#cache !== undefined) {
      const hash = PqcTokenCodec.#sha256Hex(jti);
      const cached = await this.#cache.get<boolean>(`revoked-jti:${hash}`);
      if (!cached.ok) {
        return err(cached.error);
      }
      if (cached.value === true) {
        return ok(true);
      }
    }
    return ok(false);
  }

  #opaqueCacheKey(token: string): string {
    if (this.#hashOpaqueCacheKey) {
      return `opaque-token:${PqcTokenCodec.#sha256Hex(token)}`;
    }
    return `opaque-token:${token}`;
  }

  #nowSec(): number {
    return Math.floor((this.#clock !== undefined ? this.#clock.nowMs() : Date.now()) / 1000);
  }

  static #sha256Hex(value: string): string {
    return createHash("sha256").update(value, "utf8").digest("hex");
  }

  static #isClaims(value: unknown): value is PqcTokenClaims {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return false;
    }
    if (
      !("sub" in value) ||
      typeof value.sub !== "string" ||
      value.sub.trim().length === 0 ||
      !("tenantId" in value) ||
      typeof value.tenantId !== "string" ||
      value.tenantId.trim().length === 0 ||
      !("scopes" in value) ||
      !Array.isArray(value.scopes) ||
      !value.scopes.every((scope) => typeof scope === "string") ||
      !("roles" in value) ||
      !Array.isArray(value.roles) ||
      !value.roles.every((role) => typeof role === "string") ||
      !("iat" in value) ||
      typeof value.iat !== "number" ||
      !Number.isFinite(value.iat) ||
      !("exp" in value) ||
      typeof value.exp !== "number" ||
      !Number.isFinite(value.exp) ||
      value.exp <= value.iat
    ) {
      return false;
    }

    if ("nbf" in value && value.nbf !== undefined) {
      if (typeof value.nbf !== "number" || !Number.isFinite(value.nbf)) {
        return false;
      }
    }
    if ("iss" in value && value.iss !== undefined) {
      if (typeof value.iss !== "string" || value.iss.length === 0) {
        return false;
      }
    }
    if ("aud" in value && value.aud !== undefined) {
      const validAud =
        (typeof value.aud === "string" && value.aud.length > 0) ||
        (Array.isArray(value.aud) &&
          value.aud.length > 0 &&
          value.aud.every((audItem) => typeof audItem === "string" && audItem.length > 0));
      if (!validAud) {
        return false;
      }
    }
    if ("jti" in value && value.jti !== undefined) {
      if (typeof value.jti !== "string" || value.jti.length === 0) {
        return false;
      }
    }
    if ("custom" in value && value.custom !== undefined) {
      if (
        typeof value.custom !== "object" ||
        value.custom === null ||
        Array.isArray(value.custom)
      ) {
        return false;
      }
    }

    return true;
  }
}
