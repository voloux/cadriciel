import type { EmbeddingBatch, InferenceChunk, InferenceRequest } from "../../contracts/index.js";
import type { ProviderEndpoint } from "../types/provider_endpoint.js";

export interface ModelProviderAdapter {
  readonly providerId: string;
  readonly modelFamily: string;
  readonly invokeStream: (
    endpoint: ProviderEndpoint,
    request: InferenceRequest,
    signal: AbortSignal,
  ) => AsyncIterable<InferenceChunk>;
  readonly embed: (
    endpoint: ProviderEndpoint,
    profile: string,
    inputs: readonly string[],
  ) => Promise<EmbeddingBatch>;
}
