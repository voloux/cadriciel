import { createHash } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { DeploymentRelease } from "../types/deployment_release.js";
import type { EnvironmentName } from "../types/environment_name.js";

export class PromotionController {
  readonly #releases = new Map<string, DeploymentRelease>();
  readonly #shadowStats = new Map<string, { invoked: number; errors: number }>();
  readonly #clock: ClockPort;

  constructor(clock: ClockPort = new SystemClock()) {
    this.#clock = clock;
  }

  promote(input: {
    readonly agentName: string;
    readonly environment: EnvironmentName;
    readonly digest: string;
    readonly canaryDigest?: string;
    readonly canaryTrafficPercent?: number;
    readonly shadowDigest?: string;
  }): Result<DeploymentRelease, AgentPlatformError> {
    const canaryPct = input.canaryTrafficPercent ?? 0;
    if (canaryPct < 0 || canaryPct > 100) {
      return err(
        createAgentError("VALIDATION_ERROR", "canaryTrafficPercent must be between 0 and 100."),
      );
    }
    const key = `${input.environment}:${input.agentName}`;
    const prev = this.#releases.get(key);
    const history = prev === undefined ? [input.digest] : [...prev.history, input.digest];
    const release: DeploymentRelease = {
      agentName: input.agentName,
      environment: input.environment,
      primaryDigest: input.digest,
      ...(input.canaryDigest !== undefined ? { canaryDigest: input.canaryDigest } : {}),
      canaryTrafficPercent: canaryPct,
      ...(input.shadowDigest !== undefined ? { shadowDigest: input.shadowDigest } : {}),
      history,
      updatedAtMs: this.#clock.nowMs(),
    };
    this.#releases.set(key, release);
    return ok(release);
  }

  routeRequest(
    agentName: string,
    environment: EnvironmentName,
    runId: string,
  ): Result<
    {
      readonly selectedDigest: string;
      readonly lane: "primary" | "canary";
      readonly shadowDigest?: string;
    },
    AgentPlatformError
  > {
    const release = this.#releases.get(`${environment}:${agentName}`);
    if (release === undefined) {
      return err(
        createAgentError(
          "NOT_FOUND",
          `No release found for agent "${agentName}" in "${environment}".`,
        ),
      );
    }
    let selectedDigest = release.primaryDigest;
    let lane: "primary" | "canary" = "primary";

    if (release.canaryDigest !== undefined && release.canaryTrafficPercent > 0) {
      const bucketHex = createHash("sha256").update(runId).digest("hex").slice(0, 8);
      const bucket = Number.parseInt(bucketHex, 16) % 100;
      if (bucket < release.canaryTrafficPercent) {
        selectedDigest = release.canaryDigest;
        lane = "canary";
      }
    }

    return ok({
      selectedDigest,
      lane,
      ...(release.shadowDigest !== undefined ? { shadowDigest: release.shadowDigest } : {}),
    });
  }

  async dispatchWithShadow<TResult>(input: {
    readonly agentName: string;
    readonly environment: EnvironmentName;
    readonly runId: string;
    readonly execute: (digest: string) => Promise<TResult>;
  }): Promise<
    Result<{ readonly primaryResult: TResult; readonly digestUsed: string }, AgentPlatformError>
  > {
    const routed = this.routeRequest(input.agentName, input.environment, input.runId);
    if (!routed.ok) {
      return err(routed.error);
    }
    const { selectedDigest, shadowDigest } = routed.value;
    if (shadowDigest !== undefined) {
      const stats = this.#shadowStats.get(shadowDigest) ?? { invoked: 0, errors: 0 };
      stats.invoked += 1;
      this.#shadowStats.set(shadowDigest, stats);
      void (async () => {
        try {
          await input.execute(shadowDigest);
        } catch {
          const current = this.#shadowStats.get(shadowDigest);
          if (current !== undefined) {
            current.errors += 1;
          }
        }
      })();
    }
    const primaryResult = await input.execute(selectedDigest);
    return ok({ primaryResult, digestUsed: selectedDigest });
  }

  rollback(
    agentName: string,
    environment: EnvironmentName,
    targetDigest?: string,
  ): Result<
    { readonly release: DeploymentRelease; readonly elapsedMs: number },
    AgentPlatformError
  > {
    const startMs = this.#clock.nowMs();
    const key = `${environment}:${agentName}`;
    const current = this.#releases.get(key);
    if (current === undefined || current.history.length < 2) {
      return err(
        createAgentError(
          "CONFLICT",
          `Cannot rollback "${agentName}" in "${environment}": insufficient release history.`,
        ),
      );
    }
    const priorDigest = targetDigest ?? current.history.at(-2);
    if (priorDigest === undefined || !current.history.includes(priorDigest)) {
      return err(
        createAgentError(
          "NOT_FOUND",
          `Target rollback digest "${priorDigest ?? ""}" not in history.`,
        ),
      );
    }
    const rolledBack: DeploymentRelease = {
      agentName,
      environment,
      primaryDigest: priorDigest,
      canaryTrafficPercent: 0,
      history: [...current.history, priorDigest],
      updatedAtMs: this.#clock.nowMs(),
    };
    this.#releases.set(key, rolledBack);
    return ok({ release: rolledBack, elapsedMs: Math.max(0, this.#clock.nowMs() - startMs) });
  }

  getShadowStats(shadowDigest: string): { readonly invoked: number; readonly errors: number } {
    return this.#shadowStats.get(shadowDigest) ?? { invoked: 0, errors: 0 };
  }
}
