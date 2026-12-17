import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { SecretLease } from "../types/secret_lease.js";

export class SecretBroker {
  readonly #secrets = new Map<string, string>();
  readonly #oauthConsents = new Map<string, ReadonlySet<string>>();
  readonly #issuedValues = new Set<string>();
  readonly #clock: ClockPort;
  #leaseSeq = 0;

  constructor(clock: ClockPort = new SystemClock()) {
    this.#clock = clock;
  }

  storeSecret(name: string, value: string): void {
    this.#secrets.set(name, value);
    this.#issuedValues.add(value);
  }

  grantUserOAuthConsent(userId: string, serverName: string, scopes: readonly string[]): void {
    this.#oauthConsents.set(`${userId}:${serverName}`, new Set(scopes));
  }

  acquireWorkloadLease(input: {
    readonly secretName: string;
    readonly actorNhi: string;
    readonly scopes: readonly string[];
    readonly ttlSeconds?: number;
  }): Result<SecretLease, AgentPlatformError> {
    if (!input.actorNhi.startsWith("spiffe://") && !input.actorNhi.startsWith("oidc://")) {
      return err(
        createAgentError("PERMISSION_DENIED", "Workload secret brokering requires a valid NHI."),
      );
    }
    const secretVal = this.#secrets.get(input.secretName);
    if (secretVal === undefined) {
      return err(createAgentError("NOT_FOUND", `Secret "${input.secretName}" is not registered.`));
    }
    this.#leaseSeq += 1;
    const ttlMs = Math.min((input.ttlSeconds ?? 120) * 1000, 900_000);
    return ok({
      leaseId: `lease_${String(this.#leaseSeq).padStart(6, "0")}`,
      secretName: input.secretName,
      value: secretVal,
      issuedForNhi: input.actorNhi,
      scopes: [...input.scopes],
      expiresAtMs: this.#clock.nowMs() + ttlMs,
    });
  }

  exchangeUserOAuthToken(input: {
    readonly serverName: string;
    readonly actorNhi: string;
    readonly subjectUserId: string;
    readonly requestedScopes: readonly string[];
  }): Result<SecretLease, AgentPlatformError> {
    const consent = this.#oauthConsents.get(`${input.subjectUserId}:${input.serverName}`);
    if (consent === undefined) {
      return err(
        createAgentError(
          "PERMISSION_DENIED",
          `User "${input.subjectUserId}" has not granted OAuth consent for "${input.serverName}".`,
        ),
      );
    }
    for (const scope of input.requestedScopes) {
      if (!consent.has(scope)) {
        return err(
          createAgentError(
            "PERMISSION_DENIED",
            `Scope "${scope}" exceeds user OAuth consent for "${input.serverName}".`,
          ),
        );
      }
    }
    this.#leaseSeq += 1;
    const tokenValue = `oauth_delegated_${input.serverName}_${input.subjectUserId}_${this.#leaseSeq}`;
    this.#issuedValues.add(tokenValue);
    return ok({
      leaseId: `oauth_${String(this.#leaseSeq).padStart(6, "0")}`,
      secretName: `oauth:${input.serverName}`,
      value: tokenValue,
      issuedForNhi: input.actorNhi,
      subjectUserId: input.subjectUserId,
      scopes: [...input.requestedScopes],
      expiresAtMs: this.#clock.nowMs() + 300_000,
    });
  }

  scrubSecrets(text: string): string {
    let sanitized = text;
    for (const secret of this.#issuedValues) {
      if (secret.length >= 6 && sanitized.includes(secret)) {
        sanitized = sanitized.replaceAll(secret, "[REDACTED_SECRET]");
      }
    }
    return sanitized;
  }

  listKnownSecrets(): readonly string[] {
    return [...this.#issuedValues];
  }
}
