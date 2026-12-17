import { createHash, timingSafeEqual } from "node:crypto";

import { authorizationFault, err, isPlatformFault, ok } from "../../result-pipeline/index.js";

import type { ContractAuthPolicy } from "../../api-contract/index.js";
import type { PqcTokenCodec } from "../../crypto/index.js";
import type { ClockPort } from "../../domain/index.js";
import type { AuthenticatedActor, TransportRequest } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AuthVerificationOptions } from "../types/auth_verification_options.js";

export class AuthVerifier {
  readonly #tokenCodec?: PqcTokenCodec;
  readonly #clock: ClockPort;
  readonly #options: AuthVerificationOptions;

  constructor(options: {
    readonly tokenCodec?: PqcTokenCodec;
    readonly clock: ClockPort;
    readonly authOptions?: AuthVerificationOptions;
  }) {
    if (options.tokenCodec !== undefined) {
      this.#tokenCodec = options.tokenCodec;
    }
    this.#clock = options.clock;
    this.#options = options.authOptions ?? {};
  }

  async verify(
    policy: ContractAuthPolicy | undefined,
    request: TransportRequest,
  ): Promise<
    Result<
      { readonly actor: AuthenticatedActor | null; readonly tenantId: string | null },
      PlatformFault
    >
  > {
    if (policy === undefined) {
      return err(
        authorizationFault(
          "AUTH_POLICY_MISSING",
          "Contract failed closed: no authentication scheme or audited public exemption was declared.",
        ),
      );
    }

    const headers = AuthVerifier.#normalizeHeaders(request.headers);

    if (!policy.required) {
      if (!AuthVerifier.#isValidPublicPolicy(policy)) {
        return err(
          authorizationFault(
            "INVALID_PUBLIC_EXEMPTION",
            "Public route requires explicit public: true and non-empty auditJustification.",
          ),
        );
      }
      const allowPublicTenant = this.#options.allowPublicTenantHeader ?? true;
      const rawTenant = allowPublicTenant ? headers["x-tenant-id"] : undefined;
      const tenantId = AuthVerifier.#sanitizeHeaderIdentifier(rawTenant);
      return ok({
        actor: {
          subjectId: "anonymous",
          scopes: [],
          roles: [],
          authMethod: "anonymous",
          attributes: {},
        },
        tenantId,
      });
    }

    const authHeader = headers["authorization"];
    if (authHeader !== undefined) {
      const trimmedAuth = authHeader.trim();
      if (trimmedAuth.toLowerCase() === "bearer" || /^bearer\s/i.test(trimmedAuth)) {
        const token = trimmedAuth.slice(6).trim();
        if (token.length === 0) {
          return err(
            authorizationFault("INVALID_BEARER_TOKEN", "Bearer credential must not be empty."),
          );
        }
        return this.#verifyBearer(policy, token);
      }
    }

    const apiKey = headers["x-api-key"];
    if (apiKey !== undefined) {
      return this.#verifyApiKey(policy, apiKey);
    }

    if (request.clientCertSubject !== undefined) {
      return this.#verifyMtls(policy, request.clientCertSubject);
    }

    return err(
      authorizationFault(
        "MISSING_CREDENTIALS",
        "Authentication credentials are required for this endpoint.",
      ),
    );
  }

  async #verifyBearer(
    policy: Extract<ContractAuthPolicy, { readonly required: true }>,
    token: string,
  ): Promise<
    Result<{ readonly actor: AuthenticatedActor; readonly tenantId: string | null }, PlatformFault>
  > {
    const isOpaque = token.startsWith("vopq_");
    const tokenMethod: "opaque-token" | "ml-dsa-jwt" = isOpaque ? "opaque-token" : "ml-dsa-jwt";
    const tokenMethodAllowed = AuthVerifier.#isMethodAllowed(policy.methods, tokenMethod);
    const oidcAllowed = AuthVerifier.#isMethodAllowed(policy.methods, "oidc");

    if (!tokenMethodAllowed && (!oidcAllowed || this.#options.oidcVerifier === undefined)) {
      return err(
        authorizationFault(
          "AUTH_METHOD_NOT_ALLOWED",
          `Authentication method "${tokenMethod}" is not permitted for this endpoint.`,
        ),
      );
    }

    if (this.#tokenCodec !== undefined && tokenMethodAllowed) {
      let verified: Awaited<ReturnType<PqcTokenCodec["verify"]>>;
      try {
        verified = await this.#tokenCodec.verify(token, Math.floor(this.#clock.nowMs() / 1000));
      } catch (error) {
        if (isPlatformFault(error) && error.faultClass === "TransientInfrastructureFault") {
          return err(error);
        }
        return err(
          authorizationFault("INVALID_BEARER_TOKEN", "Bearer credential verification failed."),
        );
      }

      if (verified.ok) {
        const attributes = verified.value.custom ?? {};
        const suiteCheck = AuthVerifier.#checkTokenSuite(policy.tokenSuite, token, attributes);
        if (!suiteCheck.ok) {
          return suiteCheck;
        }
        return ok({
          actor: {
            subjectId: verified.value.sub,
            scopes: verified.value.scopes,
            roles: verified.value.roles,
            authMethod: tokenMethod,
            attributes,
          },
          tenantId: verified.value.tenantId,
        });
      }

      // Never downgrade transient infrastructure faults (e.g. cache/revocation store outage) to 401.
      if (verified.error.faultClass === "TransientInfrastructureFault") {
        return err(verified.error);
      }

      if (this.#options.oidcVerifier === undefined || !oidcAllowed) {
        return err(verified.error);
      }
    }

    if (this.#options.oidcVerifier !== undefined) {
      if (!oidcAllowed) {
        return err(
          authorizationFault(
            "AUTH_METHOD_NOT_ALLOWED",
            'Authentication method "oidc" is not permitted for this endpoint.',
          ),
        );
      }
      let oidcResult: { readonly actor: AuthenticatedActor; readonly tenantId: string } | null;
      try {
        oidcResult = await this.#options.oidcVerifier(token);
      } catch (error) {
        if (isPlatformFault(error) && error.faultClass === "TransientInfrastructureFault") {
          return err(error);
        }
        return err(
          authorizationFault("INVALID_BEARER_TOKEN", "OIDC bearer credential verification failed."),
        );
      }
      if (oidcResult !== null) {
        if (!AuthVerifier.#isMethodAllowed(policy.methods, oidcResult.actor.authMethod)) {
          return err(
            authorizationFault(
              "AUTH_METHOD_NOT_ALLOWED",
              `Authentication method "${oidcResult.actor.authMethod}" is not permitted for this endpoint.`,
            ),
          );
        }
        const suiteCheck = AuthVerifier.#checkTokenSuite(
          policy.tokenSuite,
          token,
          oidcResult.actor.attributes,
        );
        if (!suiteCheck.ok) {
          return suiteCheck;
        }
        return ok(oidcResult);
      }
    }

    return err(
      authorizationFault("INVALID_BEARER_TOKEN", "Bearer credential verification failed."),
    );
  }

  async #verifyApiKey(
    policy: Extract<ContractAuthPolicy, { readonly required: true }>,
    rawApiKey: string,
  ): Promise<
    Result<{ readonly actor: AuthenticatedActor; readonly tenantId: string | null }, PlatformFault>
  > {
    if (!AuthVerifier.#isMethodAllowed(policy.methods, "api-key")) {
      return err(
        authorizationFault(
          "AUTH_METHOD_NOT_ALLOWED",
          'Authentication method "api-key" is not permitted for this endpoint.',
        ),
      );
    }

    if (this.#options.apiKeys === undefined && this.#options.apiKeyValidator === undefined) {
      return err(
        authorizationFault(
          "MISSING_CREDENTIALS",
          "Authentication credentials are required for this endpoint.",
        ),
      );
    }

    if (rawApiKey.trim().length === 0) {
      return err(authorizationFault("INVALID_API_KEY", "API key is unrecognized or revoked."));
    }

    if (this.#options.apiKeys !== undefined) {
      const entry = AuthVerifier.#matchStaticApiKey(this.#options.apiKeys, rawApiKey);
      if (entry !== undefined) {
        if (!AuthVerifier.#isMethodAllowed(policy.methods, entry.actor.authMethod)) {
          return err(
            authorizationFault(
              "AUTH_METHOD_NOT_ALLOWED",
              `Authentication method "${entry.actor.authMethod}" is not permitted for this endpoint.`,
            ),
          );
        }
        return ok(entry);
      }
    }

    if (this.#options.apiKeyValidator !== undefined) {
      let validated: { readonly actor: AuthenticatedActor; readonly tenantId: string } | null;
      try {
        validated = await this.#options.apiKeyValidator(rawApiKey);
      } catch (error) {
        if (isPlatformFault(error) && error.faultClass === "TransientInfrastructureFault") {
          return err(error);
        }
        return err(authorizationFault("INVALID_API_KEY", "API key verification failed."));
      }
      if (validated !== null) {
        if (!AuthVerifier.#isMethodAllowed(policy.methods, validated.actor.authMethod)) {
          return err(
            authorizationFault(
              "AUTH_METHOD_NOT_ALLOWED",
              `Authentication method "${validated.actor.authMethod}" is not permitted for this endpoint.`,
            ),
          );
        }
        return ok(validated);
      }
    }

    return err(authorizationFault("INVALID_API_KEY", "API key is unrecognized or revoked."));
  }

  async #verifyMtls(
    policy: Extract<ContractAuthPolicy, { readonly required: true }>,
    clientCertSubject: string,
  ): Promise<
    Result<{ readonly actor: AuthenticatedActor; readonly tenantId: string | null }, PlatformFault>
  > {
    if (!AuthVerifier.#isMethodAllowed(policy.methods, "mtls")) {
      return err(
        authorizationFault(
          "AUTH_METHOD_NOT_ALLOWED",
          'Authentication method "mtls" is not permitted for this endpoint.',
        ),
      );
    }

    if (this.#options.mtlsResolver === undefined) {
      return err(
        authorizationFault(
          "MISSING_CREDENTIALS",
          "Authentication credentials are required for this endpoint.",
        ),
      );
    }

    if (clientCertSubject.trim().length === 0) {
      return err(
        authorizationFault("INVALID_CLIENT_CERT", "Mutual TLS client certificate is unauthorized."),
      );
    }

    let resolved: { readonly actor: AuthenticatedActor; readonly tenantId: string } | null;
    try {
      resolved = await this.#options.mtlsResolver(clientCertSubject);
    } catch (error) {
      if (isPlatformFault(error) && error.faultClass === "TransientInfrastructureFault") {
        return err(error);
      }
      return err(
        authorizationFault(
          "INVALID_CLIENT_CERT",
          "Mutual TLS client certificate verification failed.",
        ),
      );
    }

    if (resolved !== null) {
      if (!AuthVerifier.#isMethodAllowed(policy.methods, resolved.actor.authMethod)) {
        return err(
          authorizationFault(
            "AUTH_METHOD_NOT_ALLOWED",
            `Authentication method "${resolved.actor.authMethod}" is not permitted for this endpoint.`,
          ),
        );
      }
      return ok(resolved);
    }

    return err(
      authorizationFault("INVALID_CLIENT_CERT", "Mutual TLS client certificate is unauthorized."),
    );
  }

  static #matchStaticApiKey(
    apiKeys: Readonly<
      Record<string, { readonly actor: AuthenticatedActor; readonly tenantId: string }>
    >,
    candidate: string,
  ): { readonly actor: AuthenticatedActor; readonly tenantId: string } | undefined {
    const candidateDigest = createHash("sha256").update(candidate, "utf8").digest();
    let matchedKey: string | undefined;
    for (const key of Object.keys(apiKeys)) {
      if (!Object.hasOwn(apiKeys, key)) {
        continue;
      }
      const keyDigest = createHash("sha256").update(key, "utf8").digest();
      if (timingSafeEqual(candidateDigest, keyDigest)) {
        matchedKey = key;
      }
    }
    if (matchedKey === undefined || !Object.hasOwn(apiKeys, matchedKey)) {
      return undefined;
    }
    return apiKeys[matchedKey];
  }

  static #isMethodAllowed(
    allowedMethods: readonly string[] | undefined,
    method: AuthenticatedActor["authMethod"],
  ): boolean {
    if (allowedMethods === undefined) {
      return true;
    }
    if (allowedMethods.includes(method)) {
      return true;
    }
    if (method === "opaque-token" && allowedMethods.includes("opaque-reference")) {
      return true;
    }
    return false;
  }

  static #checkTokenSuite(
    requiredSuite: string | undefined,
    token: string,
    attributes: Readonly<Record<string, unknown>>,
  ): Result<void, PlatformFault> {
    if (requiredSuite === undefined || requiredSuite.trim().length === 0) {
      return ok(undefined);
    }
    const expected = requiredSuite.trim().toLowerCase();
    const actual = AuthVerifier.#extractTokenSuite(token, attributes);
    if (actual === undefined) {
      return err(
        authorizationFault(
          "TOKEN_SUITE_MISMATCH",
          `Token cryptographic suite does not match required suite "${requiredSuite}".`,
        ),
      );
    }
    const normalizedActual = actual.trim().toLowerCase();
    const matched =
      normalizedActual === expected ||
      (!expected.includes(":") && normalizedActual.replace(/:node22-shim$/, "") === expected);
    if (!matched) {
      return err(
        authorizationFault(
          "TOKEN_SUITE_MISMATCH",
          `Token cryptographic suite "${actual}" does not match required suite "${requiredSuite}".`,
        ),
      );
    }
    return ok(undefined);
  }

  static #extractTokenSuite(
    token: string,
    attributes: Readonly<Record<string, unknown>>,
  ): string | undefined {
    const parts = token.split(".");
    if (parts.length === 3 && parts[0] !== undefined && parts[0].length > 0) {
      try {
        const parsed: unknown = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
        if (
          typeof parsed === "object" &&
          parsed !== null &&
          !Array.isArray(parsed) &&
          "alg" in parsed &&
          typeof parsed.alg === "string" &&
          parsed.alg.trim().length > 0
        ) {
          return parsed.alg;
        }
      } catch {
        // Fall through to attribute inspection.
      }
    }
    if (
      typeof attributes["tokenSuite"] === "string" &&
      attributes["tokenSuite"].trim().length > 0
    ) {
      return attributes["tokenSuite"];
    }
    if (typeof attributes["alg"] === "string" && attributes["alg"].trim().length > 0) {
      return attributes["alg"];
    }
    return undefined;
  }

  static #isValidPublicPolicy(policy: unknown): boolean {
    if (typeof policy !== "object" || policy === null) {
      return false;
    }
    if (!("public" in policy) || policy.public !== true) {
      return false;
    }
    if (
      !("auditJustification" in policy) ||
      typeof policy.auditJustification !== "string" ||
      policy.auditJustification.trim().length === 0
    ) {
      return false;
    }
    return true;
  }

  static #normalizeHeaders(
    headers: Readonly<Record<string, string>>,
  ): Readonly<Record<string, string>> {
    const normalized: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      const lower = key.toLowerCase();
      if (lower === "__proto__" || lower === "constructor" || lower === "prototype") {
        continue;
      }
      normalized[lower] = value;
    }
    return normalized;
  }

  static #sanitizeHeaderIdentifier(raw: string | undefined): string | null {
    if (raw === undefined) {
      return null;
    }
    for (let idx = 0; idx < raw.length; idx += 1) {
      const code = raw.charCodeAt(idx);
      if (code <= 31 || code === 127) {
        return null;
      }
    }
    const trimmed = raw.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
}
