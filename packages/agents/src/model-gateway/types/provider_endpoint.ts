import type { ProviderPricing } from "./provider_pricing.js";

export interface ProviderEndpoint {
  readonly endpointId: string;
  readonly providerId: string;
  readonly modelFamily: string;
  readonly snapshotId: string;
  readonly region: string;
  readonly zdrCertified: boolean;
  readonly cmekSupported?: boolean;
  readonly supportsReasoning: boolean;
  readonly supportsPromptCaching: boolean;
  readonly supportsBatch: boolean;
  readonly supportedExtensions: readonly string[];
  readonly pricing: ProviderPricing;
}
