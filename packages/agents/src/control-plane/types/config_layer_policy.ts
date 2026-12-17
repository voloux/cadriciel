export interface ConfigLayerPolicy {
  readonly maxCostUsd?: number;
  readonly maxSteps?: number;
  readonly maxWallClockSeconds?: number;
  readonly maxDelegationDepth?: number;
  readonly piiRedactionMode?: "strict" | "standard" | "off";
  readonly zdrProvidersOnly?: boolean;
  readonly requireCitations?: boolean;
  readonly allowedTools?: readonly string[];
  readonly allowedDomains?: readonly string[];
  readonly humanApprovalRequiredFor?: readonly string[];
  readonly networkEgressDefaultPolicy?: "deny-all" | "allow-all";
  readonly dataResidencyRegions?: readonly string[];
  readonly capabilityProfile?: string;
}
