import { createAgentError, err, ok } from "../../contracts/index.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";
import type { ConfigLayerPolicy } from "../types/config_layer_policy.js";
import type { ResolvedAgentConfig } from "../types/resolved_agent_config.js";

export class LayeredConfigResolver {
  static readonly PII_RANK: Readonly<Record<"off" | "standard" | "strict", number>> = {
    off: 0,
    standard: 1,
    strict: 2,
  };

  static resolve(layers: {
    readonly organization: ConfigLayerPolicy;
    readonly workspace?: ConfigLayerPolicy;
    readonly environment?: ConfigLayerPolicy;
    readonly agentSpec?: ConfigLayerPolicy;
    readonly runOverride?: ConfigLayerPolicy;
  }): Result<ResolvedAgentConfig, AgentPlatformError> {
    const ordered: ReadonlyArray<{
      readonly name: string;
      readonly policy: ConfigLayerPolicy | undefined;
    }> = [
      { name: "organization", policy: layers.organization },
      { name: "workspace", policy: layers.workspace },
      { name: "environment", policy: layers.environment },
      { name: "agentSpec", policy: layers.agentSpec },
      { name: "runOverride", policy: layers.runOverride },
    ];

    let current: ResolvedAgentConfig = {
      maxCostUsd: layers.organization.maxCostUsd ?? 100,
      maxSteps: layers.organization.maxSteps ?? 100,
      maxWallClockSeconds: layers.organization.maxWallClockSeconds ?? 3600,
      maxDelegationDepth: layers.organization.maxDelegationDepth ?? 4,
      piiRedactionMode: layers.organization.piiRedactionMode ?? "strict",
      zdrProvidersOnly: layers.organization.zdrProvidersOnly ?? true,
      requireCitations: layers.organization.requireCitations ?? false,
      allowedTools: layers.organization.allowedTools ?? [],
      allowedDomains: layers.organization.allowedDomains ?? [],
      humanApprovalRequiredFor: layers.organization.humanApprovalRequiredFor ?? ["destructive"],
      networkEgressDefaultPolicy: layers.organization.networkEgressDefaultPolicy ?? "deny-all",
      dataResidencyRegions: layers.organization.dataResidencyRegions ?? [],
      capabilityProfile: layers.organization.capabilityProfile ?? "reasoning-standard",
    };

    for (let idx = 1; idx < ordered.length; idx += 1) {
      const entry = ordered[idx];
      if (entry?.policy === undefined) {
        continue;
      }
      const next = entry.policy;
      const violation = LayeredConfigResolver.#validateMonotonicNarrowing(
        current,
        next,
        entry.name,
      );
      if (violation !== null) {
        return err(violation);
      }

      current = {
        maxCostUsd: next.maxCostUsd ?? current.maxCostUsd,
        maxSteps: next.maxSteps ?? current.maxSteps,
        maxWallClockSeconds: next.maxWallClockSeconds ?? current.maxWallClockSeconds,
        maxDelegationDepth: next.maxDelegationDepth ?? current.maxDelegationDepth,
        piiRedactionMode: next.piiRedactionMode ?? current.piiRedactionMode,
        zdrProvidersOnly: next.zdrProvidersOnly ?? current.zdrProvidersOnly,
        requireCitations: next.requireCitations ?? current.requireCitations,
        allowedTools: next.allowedTools ?? current.allowedTools,
        allowedDomains: next.allowedDomains ?? current.allowedDomains,
        humanApprovalRequiredFor:
          next.humanApprovalRequiredFor !== undefined
            ? [...new Set([...current.humanApprovalRequiredFor, ...next.humanApprovalRequiredFor])]
            : current.humanApprovalRequiredFor,
        networkEgressDefaultPolicy:
          next.networkEgressDefaultPolicy ?? current.networkEgressDefaultPolicy,
        dataResidencyRegions: next.dataResidencyRegions ?? current.dataResidencyRegions,
        capabilityProfile: next.capabilityProfile ?? current.capabilityProfile,
      };
    }

    return ok(current);
  }

  static #validateMonotonicNarrowing(
    parent: ResolvedAgentConfig,
    child: ConfigLayerPolicy,
    layerName: string,
  ): AgentPlatformError | null {
    if (child.maxCostUsd !== undefined && child.maxCostUsd > parent.maxCostUsd) {
      return createAgentError(
        "POLICY_DENIED",
        `Layer "${layerName}" attempted to relax maxCostUsd from ${parent.maxCostUsd} to ${child.maxCostUsd}.`,
      );
    }
    if (child.maxSteps !== undefined && child.maxSteps > parent.maxSteps) {
      return createAgentError(
        "POLICY_DENIED",
        `Layer "${layerName}" attempted to relax maxSteps from ${parent.maxSteps} to ${child.maxSteps}.`,
      );
    }
    if (
      child.maxWallClockSeconds !== undefined &&
      child.maxWallClockSeconds > parent.maxWallClockSeconds
    ) {
      return createAgentError(
        "POLICY_DENIED",
        `Layer "${layerName}" attempted to relax maxWallClockSeconds from ${parent.maxWallClockSeconds} to ${child.maxWallClockSeconds}.`,
      );
    }
    if (
      child.maxDelegationDepth !== undefined &&
      child.maxDelegationDepth > parent.maxDelegationDepth
    ) {
      return createAgentError(
        "POLICY_DENIED",
        `Layer "${layerName}" attempted to relax maxDelegationDepth from ${parent.maxDelegationDepth} to ${child.maxDelegationDepth}.`,
      );
    }
    if (
      child.piiRedactionMode !== undefined &&
      LayeredConfigResolver.PII_RANK[child.piiRedactionMode] <
        LayeredConfigResolver.PII_RANK[parent.piiRedactionMode]
    ) {
      return createAgentError(
        "POLICY_DENIED",
        `Layer "${layerName}" attempted to weaken piiRedactionMode from "${parent.piiRedactionMode}" to "${child.piiRedactionMode}".`,
      );
    }
    if (parent.zdrProvidersOnly && child.zdrProvidersOnly === false) {
      return createAgentError(
        "POLICY_DENIED",
        `Layer "${layerName}" cannot disable organization/workspace zdrProvidersOnly policy.`,
      );
    }
    if (parent.requireCitations && child.requireCitations === false) {
      return createAgentError(
        "POLICY_DENIED",
        `Layer "${layerName}" cannot disable parent requireCitations policy.`,
      );
    }
    if (
      parent.networkEgressDefaultPolicy === "deny-all" &&
      child.networkEgressDefaultPolicy === "allow-all"
    ) {
      return createAgentError(
        "POLICY_DENIED",
        `Layer "${layerName}" cannot relax networkEgressDefaultPolicy from "deny-all" to "allow-all".`,
      );
    }
    if (parent.allowedTools.length > 0 && child.allowedTools !== undefined) {
      const parentSet = new Set(parent.allowedTools);
      for (const tool of child.allowedTools) {
        if (!parentSet.has(tool)) {
          return createAgentError(
            "POLICY_DENIED",
            `Layer "${layerName}" attempted to add unauthorized tool "${tool}" outside parent allowlist.`,
          );
        }
      }
    }
    if (parent.allowedDomains.length > 0 && child.allowedDomains !== undefined) {
      const parentSet = new Set(parent.allowedDomains);
      for (const domain of child.allowedDomains) {
        if (!parentSet.has(domain)) {
          return createAgentError(
            "POLICY_DENIED",
            `Layer "${layerName}" attempted to widen allowedDomains with "${domain}".`,
          );
        }
      }
    }
    if (parent.dataResidencyRegions.length > 0 && child.dataResidencyRegions !== undefined) {
      const parentSet = new Set(parent.dataResidencyRegions);
      for (const region of child.dataResidencyRegions) {
        if (!parentSet.has(region)) {
          return createAgentError(
            "POLICY_DENIED",
            `Layer "${layerName}" attempted to add non-resident region "${region}".`,
          );
        }
      }
    }
    if (child.humanApprovalRequiredFor !== undefined) {
      const childSet = new Set(child.humanApprovalRequiredFor);
      for (const req of parent.humanApprovalRequiredFor) {
        if (!childSet.has(req)) {
          return createAgentError(
            "POLICY_DENIED",
            `Layer "${layerName}" cannot remove mandatory human approval requirement "${req}".`,
          );
        }
      }
    }
    return null;
  }
}
