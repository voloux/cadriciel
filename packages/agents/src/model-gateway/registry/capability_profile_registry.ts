import { createAgentError, err, ok } from "../../contracts/index.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";
import type { ProviderEndpoint } from "../types/provider_endpoint.js";

export class CapabilityProfileRegistry {
  static readonly ROLLING_ALIAS_PATTERN = /(?:^|[-_/:])(?:latest|stable|preview|edge)$/i;
  static readonly DATED_SNAPSHOT_PATTERN = /(?:\d{4}-\d{2}-\d{2}|v\d+\.\d+(?:\.\d+)?)$/;

  readonly #profiles = new Map<string, ProviderEndpoint[]>();

  registerProfile(
    profileName: string,
    endpoints: readonly ProviderEndpoint[],
    options?: { readonly allowUnpinnedSnapshots?: boolean },
  ): Result<void, AgentPlatformError> {
    if (profileName.trim().length === 0) {
      return err(createAgentError("VALIDATION_ERROR", "Capability profile name is required."));
    }
    if (endpoints.length === 0) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `Capability profile "${profileName}" requires at least one endpoint.`,
        ),
      );
    }
    for (const endpoint of endpoints) {
      if (CapabilityProfileRegistry.ROLLING_ALIAS_PATTERN.test(endpoint.snapshotId)) {
        return err(
          createAgentError(
            "VALIDATION_ERROR",
            `Snapshot "${endpoint.snapshotId}" uses a rolling vendor alias; pin an explicit dated snapshot ID.`,
          ),
        );
      }
      if (
        options?.allowUnpinnedSnapshots !== true &&
        !CapabilityProfileRegistry.DATED_SNAPSHOT_PATTERN.test(endpoint.snapshotId)
      ) {
        return err(
          createAgentError(
            "VALIDATION_ERROR",
            `Snapshot "${endpoint.snapshotId}" must include an explicit dated or versioned pin (e.g. -2026-06-15).`,
          ),
        );
      }
    }
    this.#profiles.set(profileName, [...endpoints]);
    return ok(undefined);
  }

  getEndpoints(profileName: string): readonly ProviderEndpoint[] {
    return this.#profiles.get(profileName) ?? [];
  }

  listProfiles(): readonly string[] {
    return [...this.#profiles.keys()];
  }
}
