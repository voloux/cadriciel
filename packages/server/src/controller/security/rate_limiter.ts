import { err, ok, transientFault } from "../../result-pipeline/index.js";

import type { ContractRateLimitPolicy } from "../../api-contract/index.js";
import type { ClockPort } from "../../domain/index.js";
import type { AuthenticatedActor, KeyValueCachePort, TransportRequest } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class RateLimiter {
  static readonly #MAX_TRACKED_WINDOWS = 10_000;

  readonly #cache?: KeyValueCachePort;
  readonly #clock?: ClockPort;
  readonly #corsAllowlist: readonly string[];
  readonly #corsOptions?: {
    readonly allowMethods?: readonly string[];
    readonly allowHeaders?: readonly string[];
    readonly exposeHeaders?: readonly string[];
    readonly credentials?: boolean;
    readonly maxAgeSeconds?: number;
  };
  readonly #securityHeaderOverrides?: Readonly<Record<string, string | null>>;
  readonly #trustedProxies: ReadonlySet<string>;
  readonly #failClosedOnCacheError: boolean;
  readonly #windowEnds = new Map<string, number>();

  constructor(options: {
    readonly cache?: KeyValueCachePort;
    readonly clock?: ClockPort;
    readonly corsAllowlist?: readonly string[];
    readonly corsOptions?: {
      readonly allowMethods?: readonly string[];
      readonly allowHeaders?: readonly string[];
      readonly exposeHeaders?: readonly string[];
      readonly credentials?: boolean;
      readonly maxAgeSeconds?: number;
    };
    readonly securityHeaders?: Readonly<Record<string, string | null>>;
    readonly trustedProxies?: readonly string[];
    readonly failClosedOnCacheError?: boolean;
  }) {
    if (options.cache !== undefined) {
      this.#cache = options.cache;
    }
    if (options.clock !== undefined) {
      this.#clock = options.clock;
    }
    this.#corsAllowlist = options.corsAllowlist ?? [];
    if (options.corsOptions !== undefined) {
      this.#corsOptions = options.corsOptions;
    }
    if (options.securityHeaders !== undefined) {
      this.#securityHeaderOverrides = options.securityHeaders;
    }
    this.#trustedProxies = new Set(
      (options.trustedProxies ?? []).map((ip) => ip.trim()).filter((ip) => ip.length > 0),
    );
    this.#failClosedOnCacheError = options.failClosedOnCacheError ?? false;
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
    const clientIp = this.#resolveClientIp(input.request);
    const bucketKey = RateLimiter.#buildKey(
      input.routeKey,
      input.policy.keyBy,
      input.tenantId,
      input.actor?.subjectId ?? null,
      clientIp,
    );

    const nowMs = this.#nowMs();
    let countRes: Result<number, PlatformFault>;
    try {
      countRes = await this.#cache.increment(bucketKey, {
        delta: 1,
        windowMs: input.policy.windowMs,
      });
    } catch {
      if (this.#failClosedOnCacheError) {
        return err(
          transientFault("RATE_LIMIT_STORE_UNAVAILABLE", "Rate limit store is unavailable.", 1000),
        );
      }
      return ok({});
    }

    if (!countRes.ok) {
      if (this.#failClosedOnCacheError) {
        return err(countRes.error);
      }
      return ok({});
    }

    const windowEnd = this.#resolveWindowEnd(
      bucketKey,
      countRes.value,
      nowMs,
      input.policy.windowMs,
    );
    const remainingMs = Math.max(1, Math.min(input.policy.windowMs, windowEnd - nowMs));
    const remaining = Math.max(0, input.policy.maxRequests - countRes.value);
    const headers: Record<string, string> = {
      "x-ratelimit-limit": String(input.policy.maxRequests),
      "x-ratelimit-remaining": String(remaining),
      "x-ratelimit-reset": String(Math.ceil(windowEnd / 1000)),
    };

    if (countRes.value > input.policy.maxRequests) {
      const exceededHeaders: Record<string, string> = {
        "x-ratelimit-limit": String(input.policy.maxRequests),
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": String(Math.ceil(windowEnd / 1000)),
      };
      return err(
        transientFault(
          "RATE_LIMIT_EXCEEDED",
          "Rate limit exceeded for this route.",
          remainingMs,
          undefined,
          { headers: exceededHeaders },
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

    if (this.#securityHeaderOverrides !== undefined) {
      for (const [rawKey, rawValue] of Object.entries(this.#securityHeaderOverrides)) {
        const lowerKey = rawKey.toLowerCase();
        if (lowerKey === "__proto__" || lowerKey === "constructor" || lowerKey === "prototype") {
          continue;
        }
        if (rawValue === null) {
          Reflect.deleteProperty(headers, lowerKey);
        } else {
          headers[lowerKey] = rawValue;
        }
      }
    }

    if (this.#corsAllowlist.length > 0) {
      headers["vary"] = RateLimiter.#appendVary(headers["vary"], "Origin");
      if (originHeader !== undefined && this.#corsAllowlist.includes(originHeader)) {
        headers["access-control-allow-origin"] = originHeader;
        if (this.#corsOptions !== undefined) {
          if (
            this.#corsOptions.allowMethods !== undefined &&
            this.#corsOptions.allowMethods.length > 0
          ) {
            headers["access-control-allow-methods"] = this.#corsOptions.allowMethods.join(", ");
          }
          if (
            this.#corsOptions.allowHeaders !== undefined &&
            this.#corsOptions.allowHeaders.length > 0
          ) {
            headers["access-control-allow-headers"] = this.#corsOptions.allowHeaders.join(", ");
          }
          if (
            this.#corsOptions.exposeHeaders !== undefined &&
            this.#corsOptions.exposeHeaders.length > 0
          ) {
            headers["access-control-expose-headers"] = this.#corsOptions.exposeHeaders.join(", ");
          }
          if (this.#corsOptions.credentials === true && originHeader !== "*") {
            headers["access-control-allow-credentials"] = "true";
          }
          if (
            this.#corsOptions.maxAgeSeconds !== undefined &&
            Number.isFinite(this.#corsOptions.maxAgeSeconds) &&
            this.#corsOptions.maxAgeSeconds >= 0
          ) {
            headers["access-control-max-age"] = String(Math.floor(this.#corsOptions.maxAgeSeconds));
          }
        }
      }
    }

    return headers;
  }

  #nowMs(): number {
    return this.#clock === undefined ? Date.now() : this.#clock.nowMs();
  }

  #resolveWindowEnd(bucketKey: string, count: number, nowMs: number, windowMs: number): number {
    const safeWindowMs = Math.max(1, windowMs);
    const existingEnd = this.#windowEnds.get(bucketKey);
    if (count === 1 || existingEnd === undefined || existingEnd <= nowMs) {
      if (this.#windowEnds.size >= RateLimiter.#MAX_TRACKED_WINDOWS) {
        for (const [trackedKey, trackedEnd] of this.#windowEnds) {
          if (trackedEnd <= nowMs) {
            this.#windowEnds.delete(trackedKey);
          }
        }
        if (this.#windowEnds.size >= RateLimiter.#MAX_TRACKED_WINDOWS) {
          const firstKey = this.#windowEnds.keys().next().value;
          if (firstKey !== undefined) {
            this.#windowEnds.delete(firstKey);
          }
        }
      }
      const nextEnd =
        count === 1 ? nowMs + safeWindowMs : (Math.floor(nowMs / safeWindowMs) + 1) * safeWindowMs;
      this.#windowEnds.set(bucketKey, nextEnd);
      return nextEnd;
    }
    return existingEnd;
  }

  #resolveClientIp(request: TransportRequest): string {
    const remoteIp = request.remoteIp.trim();
    if (this.#trustedProxies.size === 0 || !this.#trustedProxies.has(remoteIp)) {
      return remoteIp;
    }
    const xff = RateLimiter.#getHeaderCaseInsensitive(request.headers, "x-forwarded-for");
    if (xff === undefined || xff.trim().length === 0) {
      return remoteIp;
    }
    const hops = xff
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    for (let idx = hops.length - 1; idx >= 0; idx -= 1) {
      const hop = hops[idx];
      if (hop !== undefined && !this.#trustedProxies.has(hop)) {
        return hop;
      }
    }
    return remoteIp;
  }

  static #getHeaderCaseInsensitive(
    headers: Readonly<Record<string, string>>,
    targetLower: string,
  ): string | undefined {
    const direct = headers[targetLower];
    if (direct !== undefined) {
      return direct;
    }
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === targetLower) {
        return value;
      }
    }
    return undefined;
  }

  static #appendVary(existing: string | undefined, token: string): string {
    if (existing === undefined || existing.trim().length === 0) {
      return token;
    }
    const existingTokens = existing.split(",").map((item) => item.trim().toLowerCase());
    if (existingTokens.includes(token.toLowerCase())) {
      return existing;
    }
    return `${existing}, ${token}`;
  }

  static #buildKey(
    routeKey: string,
    keyBy: ContractRateLimitPolicy["keyBy"],
    tenantId: string | null,
    subjectId: string | null,
    remoteIp: string,
  ): string {
    const effectiveSubjectId =
      subjectId === null || subjectId === "anonymous" || subjectId.trim().length === 0
        ? null
        : subjectId;

    switch (keyBy) {
      case "tenant": {
        return `rl:${routeKey}:tenant:${tenantId ?? "anon"}`;
      }
      case "actor": {
        return `rl:${routeKey}:actor:${effectiveSubjectId ?? remoteIp}`;
      }
      case "ip": {
        return `rl:${routeKey}:ip:${remoteIp}`;
      }
      case "composite": {
        return `rl:${routeKey}:${tenantId ?? "anon"}:${effectiveSubjectId ?? "anon"}:${remoteIp}`;
      }
    }
  }
}
