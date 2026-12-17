import { err, ok, transientFault } from "../../result-pipeline/index.js";

import type { ContractRateLimitPolicy } from "../../api-contract/index.js";
import type { AuthenticatedActor, KeyValueCachePort, TransportRequest } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class RateLimiter {
  readonly #cache?: KeyValueCachePort;
  readonly #corsAllowlist: readonly string[];

  constructor(options: {
    readonly cache?: KeyValueCachePort;
    readonly corsAllowlist?: readonly string[];
  }) {
    if (options.cache !== undefined) {
      this.#cache = options.cache;
    }
    this.#corsAllowlist = options.corsAllowlist ?? [];
  }

  async check(input: {
    readonly routeKey: string;
    readonly policy: ContractRateLimitPolicy | undefined;
    readonly request: TransportRequest;
    readonly tenantId: string | null;
    readonly actor: AuthenticatedActor | null;
  }): Promise<Result<Readonly<Record<string, string>>, PlatformFault>> {
    if (input.policy === undefined || this.#cache === undefined) {
      return ok({});
    }
    const bucketKey = RateLimiter.#buildKey(
      input.routeKey,
      input.policy.keyBy,
      input.tenantId,
      input.actor?.subjectId ?? null,
      input.request.remoteIp,
    );
    const countRes = await this.#cache.increment(bucketKey, {
      delta: 1,
      windowMs: input.policy.windowMs,
    });
    if (!countRes.ok) {
      return ok({});
    }
    const remaining = Math.max(0, input.policy.maxRequests - countRes.value);
    const headers: Record<string, string> = {
      "x-ratelimit-limit": String(input.policy.maxRequests),
      "x-ratelimit-remaining": String(remaining),
    };
    if (countRes.value > input.policy.maxRequests) {
      return err(
        transientFault(
          "RATE_LIMIT_EXCEEDED",
          "Rate limit exceeded for this route.",
          input.policy.windowMs,
        ),
      );
    }
    return ok(headers);
  }

  buildSecurityHeaders(originHeader?: string): Readonly<Record<string, string>> {
    const headers: Record<string, string> = {
      "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      "referrer-policy": "no-referrer",
    };
    if (originHeader !== undefined && this.#corsAllowlist.includes(originHeader)) {
      headers["access-control-allow-origin"] = originHeader;
      headers["vary"] = "Origin";
    }
    return headers;
  }

  static #buildKey(
    routeKey: string,
    keyBy: ContractRateLimitPolicy["keyBy"],
    tenantId: string | null,
    subjectId: string | null,
    remoteIp: string,
  ): string {
    switch (keyBy) {
      case "tenant": {
        return `rl:${routeKey}:tenant:${tenantId ?? "anon"}`;
      }
      case "actor": {
        return `rl:${routeKey}:actor:${subjectId ?? remoteIp}`;
      }
      case "ip": {
        return `rl:${routeKey}:ip:${remoteIp}`;
      }
      case "composite": {
        return `rl:${routeKey}:${tenantId ?? "anon"}:${subjectId ?? "anon"}:${remoteIp}`;
      }
    }
  }
}
