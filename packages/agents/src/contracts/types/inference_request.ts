import type { CanonicalMessage } from "./canonical_message.js";
import type { ReasoningEffort } from "./reasoning_effort.js";
import type { ToolDescriptor } from "./tool_descriptor.js";

export interface InferenceRequest {
  readonly runId: string;
  readonly tenantId: string;
  readonly workspaceId?: string;
  readonly sessionAffinityKey?: string;
  readonly capabilityProfile: string;
  readonly fallbackProfiles?: readonly string[];
  readonly messages: readonly CanonicalMessage[];
  readonly tools?: readonly ToolDescriptor[];
  readonly outputJsonSchema?: Readonly<Record<string, unknown>>;
  readonly reasoning?: {
    readonly effort: ReasoningEffort;
    readonly maxThinkingTokens?: number;
    readonly returnThinkingSummary?: boolean;
  };
  readonly promptCaching?: "disabled" | "preferred" | "required";
  readonly dataResidencyRegions?: readonly string[];
  readonly zdrProvidersOnly?: boolean;
  readonly maxCostRemainingUsd: number;
  readonly providerExtensions?: Readonly<Record<string, unknown>>;
}
