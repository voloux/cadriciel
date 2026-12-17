import { createHash } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { EnvironmentName } from "../types/environment_name.js";
import type { ImmutableArtifact } from "../types/immutable_artifact.js";

export class ArtifactRegistry {
  readonly #byRef = new Map<string, ImmutableArtifact>();
  readonly #latestByKey = new Map<string, ImmutableArtifact>();
  readonly #clock: ClockPort;

  constructor(clock: ClockPort = new SystemClock()) {
    this.#clock = clock;
  }

  publish(input: {
    readonly kind: ImmutableArtifact["kind"];
    readonly name: string;
    readonly version: string;
    readonly content: string;
  }): ImmutableArtifact {
    const digestSha256 = createHash("sha256").update(input.content).digest("hex");
    const ref = `${input.name}@sha256:${digestSha256}`;
    const existing = this.#byRef.get(ref);
    if (existing !== undefined) {
      return existing;
    }
    const artifact: ImmutableArtifact = Object.freeze({
      kind: input.kind,
      name: input.name,
      version: input.version,
      digestSha256,
      ref,
      content: input.content,
      createdAtIso: this.#clock.nowIso(),
    });
    this.#byRef.set(ref, artifact);
    this.#latestByKey.set(`${input.kind}:${input.name}`, artifact);
    return artifact;
  }

  resolve(
    ref: string,
    environment: EnvironmentName,
    kind?: ImmutableArtifact["kind"],
  ): Result<ImmutableArtifact, AgentPlatformError> {
    if (ref.endsWith(":latest") || ref.endsWith("@latest")) {
      if (environment === "prod") {
        return err(
          createAgentError(
            "POLICY_DENIED",
            `Production runs must resolve exact SHA-256 digests, not mutable tag "${ref}".`,
          ),
        );
      }
      const baseName = ref.replace(/(?::latest|@latest)$/, "");
      const key = kind === undefined ? undefined : `${kind}:${baseName}`;
      const hit =
        key === undefined
          ? [...this.#latestByKey.values()].find((item) => item.name === baseName)
          : this.#latestByKey.get(key);
      if (hit === undefined) {
        return err(createAgentError("NOT_FOUND", `Artifact "${ref}" not found.`));
      }
      return ok(hit);
    }

    const found = this.#byRef.get(ref);
    if (found === undefined) {
      return err(createAgentError("NOT_FOUND", `Immutable artifact "${ref}" not found.`));
    }
    const actualHash = createHash("sha256").update(found.content).digest("hex");
    if (actualHash !== found.digestSha256) {
      return err(
        createAgentError(
          "COMPLIANCE_VIOLATION",
          `Artifact "${ref}" failed SHA-256 integrity verification.`,
        ),
      );
    }
    return ok(found);
  }

  listArtifacts(kind?: ImmutableArtifact["kind"]): readonly ImmutableArtifact[] {
    const all = [...this.#byRef.values()];
    return kind === undefined ? all : all.filter((item) => item.kind === kind);
  }
}
