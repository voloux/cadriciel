import { createHash } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { ProceduralHeuristicBundle } from "../types/procedural_heuristic_bundle.js";

export class ProceduralMemoryRegistry {
  readonly #bundles = new Map<string, ProceduralHeuristicBundle>();
  readonly #latestByName = new Map<string, ProceduralHeuristicBundle>();
  readonly #clock: ClockPort;

  constructor(clock: ClockPort = new SystemClock()) {
    this.#clock = clock;
  }

  promoteEvaluatedVersion(input: {
    readonly name: string;
    readonly version: string;
    readonly rules: readonly string[];
    readonly counterExamples?: readonly string[];
    readonly evaluationGateId: string;
    readonly gatePassed: boolean;
  }): Result<ProceduralHeuristicBundle, AgentPlatformError> {
    if (!input.gatePassed || input.evaluationGateId.trim().length === 0) {
      return err(
        createAgentError(
          "POLICY_DENIED",
          "Procedural memory updates require a passing offline evaluation gate.",
        ),
      );
    }
    const payload = JSON.stringify({
      name: input.name,
      version: input.version,
      rules: input.rules,
      counterExamples: input.counterExamples ?? [],
    });
    const digestSha256 = createHash("sha256").update(payload).digest("hex");
    const bundle: ProceduralHeuristicBundle = Object.freeze({
      name: input.name,
      version: input.version,
      digestSha256,
      rules: Object.freeze([...input.rules]),
      counterExamples: Object.freeze([...(input.counterExamples ?? [])]),
      promotedByGateId: input.evaluationGateId,
      promotedAtIso: this.#clock.nowIso(),
    });
    this.#bundles.set(`${input.name}@sha256:${digestSha256}`, bundle);
    this.#latestByName.set(input.name, bundle);
    return ok(bundle);
  }

  attemptLiveRuntimeMutation(): Result<never, AgentPlatformError> {
    return err(
      createAgentError(
        "PERMISSION_DENIED",
        "Procedural memory is strictly read-only during live agent runs. Submit candidate diffs through offline evaluation gates.",
      ),
    );
  }

  getByRef(ref: string): ProceduralHeuristicBundle | undefined {
    return this.#bundles.get(ref);
  }

  getLatest(name: string): ProceduralHeuristicBundle | undefined {
    return this.#latestByName.get(name);
  }
}
