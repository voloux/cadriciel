import type { EmbeddingBatch } from "./embedding_batch.js";
import type { InferenceChunk } from "./inference_chunk.js";
import type { InferenceRequest } from "./inference_request.js";

export interface ModelGateway {
  readonly invoke: (req: InferenceRequest, signal: AbortSignal) => AsyncIterable<InferenceChunk>;
  readonly embed: (profile: string, inputs: readonly string[]) => Promise<EmbeddingBatch>;
}
