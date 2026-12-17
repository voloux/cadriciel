import { SystemClock } from "../../contracts/index.js";

import type {
  ClockPort,
  InferenceChunk,
  InferenceRequest,
  ModelGateway,
} from "../../contracts/index.js";
import type { BatchInferenceJob } from "../types/batch_inference_job.js";

export class AsyncBatchInferenceQueue {
  readonly #jobs = new Map<string, BatchInferenceJob>();
  readonly #gateway: ModelGateway;
  readonly #clock: ClockPort;
  readonly #discountFactor: number;
  #seq = 0;

  constructor(options: {
    readonly gateway: ModelGateway;
    readonly clock?: ClockPort;
    readonly discountFactor?: number;
  }) {
    this.#gateway = options.gateway;
    this.#clock = options.clock ?? new SystemClock();
    this.#discountFactor = options.discountFactor ?? 0.5;
  }

  enqueue(input: {
    readonly tenantId: string;
    readonly profile: string;
    readonly requests: readonly InferenceRequest[];
  }): BatchInferenceJob {
    this.#seq += 1;
    const jobId = `batch_${String(this.#seq).padStart(6, "0")}`;
    const job: BatchInferenceJob = {
      jobId,
      tenantId: input.tenantId,
      profile: input.profile,
      status: "queued",
      requests: [...input.requests],
      discountFactor: this.#discountFactor,
      createdAtMs: this.#clock.nowMs(),
    };
    this.#jobs.set(jobId, job);
    return job;
  }

  async processJob(jobId: string): Promise<BatchInferenceJob> {
    const existing = this.#jobs.get(jobId);
    if (existing === undefined) {
      throw new Error(`Batch job "${jobId}" not found.`);
    }
    this.#jobs.set(jobId, { ...existing, status: "running" });

    const allResults: Array<readonly InferenceChunk[]> = [];
    let totalCostUsd = 0;

    try {
      const perRequest = await Promise.all(
        existing.requests.map(async (req) => {
          const controller = new AbortController();
          const chunks: InferenceChunk[] = [];
          let reqCost = 0;
          for await (const chunk of this.#gateway.invoke(req, controller.signal)) {
            if (chunk.type === "usage" && chunk.usage !== undefined) {
              const discounted = Number((chunk.usage.costUsd * this.#discountFactor).toFixed(8));
              reqCost += discounted;
              chunks.push({ ...chunk, usage: { ...chunk.usage, costUsd: discounted } });
            } else {
              chunks.push(chunk);
            }
          }
          return { chunks, reqCost };
        }),
      );
      for (const item of perRequest) {
        allResults.push(item.chunks);
        totalCostUsd += item.reqCost;
      }
      const completed: BatchInferenceJob = {
        ...existing,
        status: "completed",
        results: allResults,
        totalCostUsd: Number(totalCostUsd.toFixed(8)),
        completedAtMs: this.#clock.nowMs(),
      };
      this.#jobs.set(jobId, completed);
      return completed;
    } catch {
      const failed: BatchInferenceJob = {
        ...existing,
        status: "failed",
        completedAtMs: this.#clock.nowMs(),
      };
      this.#jobs.set(jobId, failed);
      return failed;
    }
  }

  getJob(jobId: string): BatchInferenceJob | undefined {
    return this.#jobs.get(jobId);
  }
}
