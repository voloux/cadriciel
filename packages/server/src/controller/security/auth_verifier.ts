import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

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

    if (!policy.required) {
      if (policy.auditJustification.trim().length === 0) {
        return err(
          authorizationFault(
            "INVALID_PUBLIC_EXEMPTION",
            "Public route requires explicit public: true and non-empty auditJustification.",
          ),
        );
      }
      return ok({
        actor: {
          subjectId: "anonymous",
          scopes: [],
          roles: [],
          authMethod: "anonymous",
          attributes: {},
        },
        tenantId: request.headers["x-tenant-id"] ?? null,
      });
    }

    const authHeader = request.headers["authorization"];
    if (authHeader?.toLowerCase().startsWith("bearer ") === true) {
      const token = authHeader.slice(7).trim();
      if (this.#tokenCodec !== undefined) {
        const verified = await this.#tokenCodec.verify(
          token,
          Math.floor(this.#clock.nowMs() / 1000),
        );
        if (verified.ok) {
          return ok({
            actor: {
              subjectId: verified.value.sub,
              scopes: verified.value.scopes,
              roles: verified.value.roles,
              authMethod: token.startsWith("vopq_") ? "opaque-token" : "ml-dsa-jwt",
              attributes: verified.value.custom ?? {},
            },
            tenantId: verified.value.tenantId,
          });
        }
        if (this.#options.oidcVerifier === undefined) {
          return err(verified.error);
        }
      }
      if (this.#options.oidcVerifier !== undefined) {
        const oidcResult = await this.#options.oidcVerifier(token);
        if (oidcResult !== null) {
          return ok(oidcResult);
        }
      }
      return err(
        authorizationFault("INVALID_BEARER_TOKEN", "Bearer credential verification failed."),
      );
    }

    const apiKey = request.headers["x-api-key"];
    if (apiKey !== undefined && this.#options.apiKeys !== undefined) {
      const entry = this.#options.apiKeys[apiKey];
      if (entry !== undefined) {
        return ok(entry);
      }
      return err(authorizationFault("INVALID_API_KEY", "API key is unrecognized or revoked."));
    }

    if (request.clientCertSubject !== undefined && this.#options.mtlsResolver !== undefined) {
      const resolved = this.#options.mtlsResolver(request.clientCertSubject);
      if (resolved !== null) {
        return ok(resolved);
      }
      return err(
        authorizationFault("INVALID_CLIENT_CERT", "Mutual TLS client certificate is unauthorized."),
      );
    }

    return err(
      authorizationFault(
        "MISSING_CREDENTIALS",
        "Authentication credentials are required for this endpoint.",
      ),
    );
  }
}
