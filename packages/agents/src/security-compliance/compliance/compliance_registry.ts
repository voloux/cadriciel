import { createAgentError, err, ok } from "../../contracts/index.js";

import type {
  AgentPlatformError,
  AgentSpecManifest,
  EuAiActRiskTier,
  Result,
} from "../../contracts/index.js";

export class ComplianceRegistry {
  readonly #records = new Map<
    string,
    {
      readonly agentName: string;
      readonly version: string;
      readonly owner: string;
      readonly riskTier: EuAiActRiskTier;
      readonly disclosureRequired: boolean;
      readonly c2paMarkingEnabled: boolean;
      readonly auditRetentionDays: number;
    }
  >();

  registerAgentCompliance(
    manifest: AgentSpecManifest,
  ): Result<
    {
      readonly agentName: string;
      readonly version: string;
      readonly owner: string;
      readonly riskTier: EuAiActRiskTier;
    },
    AgentPlatformError
  > {
    const { name, version, owner, compliance } = manifest.metadata;
    if (owner.trim().length === 0) {
      return err(
        createAgentError("COMPLIANCE_VIOLATION", `Agent "${name}" must assign a compliance owner.`),
      );
    }
    if (compliance.euAiActRiskTier === "prohibited") {
      return err(
        createAgentError(
          "COMPLIANCE_VIOLATION",
          `Agent "${name}" declares prohibited EU AI Act risk tier and is rejected outright.`,
        ),
      );
    }
    if (
      compliance.euAiActRiskTier === "high-risk" &&
      manifest.spec.governance.auditRetentionDays < 180
    ) {
      return err(
        createAgentError(
          "COMPLIANCE_VIOLATION",
          `High-risk EU AI Act agent "${name}" requires at least 180 days audit retention (got ${manifest.spec.governance.auditRetentionDays}).`,
        ),
      );
    }

    const entry = {
      agentName: name,
      version,
      owner,
      riskTier: compliance.euAiActRiskTier,
      disclosureRequired: compliance.disclosureRequired,
      c2paMarkingEnabled: compliance.c2paMarkingEnabled,
      auditRetentionDays: manifest.spec.governance.auditRetentionDays,
    };
    this.#records.set(`${name}@${version}`, entry);
    return ok({ agentName: name, version, owner, riskTier: compliance.euAiActRiskTier });
  }

  getRecord(
    agentName: string,
    version: string,
  ):
    | {
        readonly agentName: string;
        readonly version: string;
        readonly owner: string;
        readonly riskTier: EuAiActRiskTier;
        readonly disclosureRequired: boolean;
        readonly c2paMarkingEnabled: boolean;
        readonly auditRetentionDays: number;
      }
    | undefined {
    return this.#records.get(`${agentName}@${version}`);
  }
}
