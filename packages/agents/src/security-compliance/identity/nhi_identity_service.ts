import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { DualSubjectToken } from "../types/dual_subject_token.js";
import type { NhiRegistration } from "../types/nhi_registration.js";

export class NhiIdentityService {
  readonly #registrations = new Map<string, NhiRegistration>();
  readonly #revokedJtis = new Set<string>();
  readonly #signingKey: Buffer;
  readonly #clock: ClockPort;
  #tokenSeq = 0;

  constructor(options?: { readonly signingKey?: string | Buffer; readonly clock?: ClockPort }) {
    if (options?.signingKey === undefined) {
      this.#signingKey = randomBytes(32);
    } else if (Buffer.isBuffer(options.signingKey)) {
      this.#signingKey = options.signingKey;
    } else {
      this.#signingKey = Buffer.from(options.signingKey, "utf8");
    }
    this.#clock = options?.clock ?? new SystemClock();
  }

  registerAgentNhi(input: {
    readonly nhiId: string;
    readonly agentName: string;
    readonly tenantId: string;
    readonly leastAgencyScopes: readonly string[];
  }): Result<NhiRegistration, AgentPlatformError> {
    if (!input.nhiId.startsWith("spiffe://") && !input.nhiId.startsWith("oidc://")) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `NHI "${input.nhiId}" must use a spiffe:// or oidc:// cryptographic workload URI.`,
        ),
      );
    }
    const record: NhiRegistration = {
      nhiId: input.nhiId,
      agentName: input.agentName,
      tenantId: input.tenantId,
      leastAgencyScopes: [...new Set(input.leastAgencyScopes)],
      issuedAtMs: this.#clock.nowMs(),
      active: true,
    };
    this.#registrations.set(input.nhiId, record);
    return ok(record);
  }

  revokeAgentNhi(nhiId: string): boolean {
    const existing = this.#registrations.get(nhiId);
    if (existing === undefined) {
      return false;
    }
    this.#registrations.set(nhiId, { ...existing, active: false });
    return true;
  }

  mintDualSubjectToken(input: {
    readonly actorNhi: string;
    readonly subjectUserId: string;
    readonly tenantId: string;
    readonly userScopes: readonly string[];
    readonly ttlSeconds?: number;
  }): Result<DualSubjectToken, AgentPlatformError> {
    const registration = this.#registrations.get(input.actorNhi);
    if (registration === undefined || !registration.active) {
      return err(
        createAgentError(
          "PERMISSION_DENIED",
          `Agent NHI "${input.actorNhi}" is unregistered or revoked.`,
        ),
      );
    }
    if (registration.tenantId !== input.tenantId) {
      return err(
        createAgentError(
          "PERMISSION_DENIED",
          `Agent NHI "${input.actorNhi}" does not belong to tenant "${input.tenantId}".`,
        ),
      );
    }
    if (input.subjectUserId.trim().length === 0) {
      return err(
        createAgentError("VALIDATION_ERROR", "Dual-subject token requires a non-empty user ID."),
      );
    }

    const agentScopeSet = new Set(registration.leastAgencyScopes);
    const effectiveScopes = [...new Set(input.userScopes)].filter((scope) =>
      agentScopeSet.has(scope),
    );
    const issuedAtMs = this.#clock.nowMs();
    const ttlMs = Math.min(Math.max((input.ttlSeconds ?? 300) * 1000, 1000), 3_600_000);
    this.#tokenSeq += 1;
    const jti = `dst_${String(this.#tokenSeq).padStart(6, "0")}`;

    const unsigned = {
      jti,
      actor: input.actorNhi,
      subject: input.subjectUserId,
      tenantId: input.tenantId,
      effectiveScopes,
      issuedAtMs,
      expiresAtMs: issuedAtMs + ttlMs,
    };

    const signature = this.#signPayload(unsigned);
    return ok({ ...unsigned, signature });
  }

  verifyDualSubjectToken(token: DualSubjectToken): Result<DualSubjectToken, AgentPlatformError> {
    if (this.#revokedJtis.has(token.jti)) {
      return err(createAgentError("PERMISSION_DENIED", `Token "${token.jti}" has been revoked.`));
    }
    const registration = this.#registrations.get(token.actor);
    if (registration === undefined || !registration.active) {
      return err(
        createAgentError("PERMISSION_DENIED", `Agent NHI "${token.actor}" is not active.`),
      );
    }
    if (this.#clock.nowMs() > token.expiresAtMs) {
      return err(createAgentError("PERMISSION_DENIED", `Token "${token.jti}" has expired.`));
    }
    const expected = this.#signPayload({
      jti: token.jti,
      actor: token.actor,
      subject: token.subject,
      tenantId: token.tenantId,
      effectiveScopes: token.effectiveScopes,
      issuedAtMs: token.issuedAtMs,
      expiresAtMs: token.expiresAtMs,
    });
    const sigBuf = Buffer.from(token.signature, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      return err(
        createAgentError(
          "PERMISSION_DENIED",
          `Token "${token.jti}" signature verification failed.`,
        ),
      );
    }
    return ok(token);
  }

  revokeToken(jti: string): void {
    this.#revokedJtis.add(jti);
  }

  getRegistration(nhiId: string): NhiRegistration | undefined {
    return this.#registrations.get(nhiId);
  }

  #signPayload(payload: Readonly<Record<string, unknown>>): string {
    return createHmac("sha256", this.#signingKey).update(JSON.stringify(payload)).digest("hex");
  }
}
