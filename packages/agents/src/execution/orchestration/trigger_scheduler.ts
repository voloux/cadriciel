import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { TriggerJob } from "../types/trigger_job.js";

export class TriggerScheduler {
  static readonly MAX_DURABLE_WAIT_MS = 30 * 86_400_000;

  readonly #jobs = new Map<string, TriggerJob>();
  readonly #clock: ClockPort;
  #seq = 0;

  constructor(clock: ClockPort = new SystemClock()) {
    this.#clock = clock;
  }

  scheduleTrigger(input: {
    readonly triggerType: TriggerJob["triggerType"];
    readonly source: string;
    readonly tenantId: string;
    readonly agentName: string;
    readonly payload: Readonly<Record<string, unknown>>;
    readonly delayMs?: number;
    readonly signalName?: string;
  }): Result<TriggerJob, AgentPlatformError> {
    const delayMs = input.delayMs ?? 0;
    if (delayMs < 0 || delayMs > TriggerScheduler.MAX_DURABLE_WAIT_MS) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `Durable wait duration (${delayMs} ms) must be between 0 and 30 days (${TriggerScheduler.MAX_DURABLE_WAIT_MS} ms).`,
        ),
      );
    }
    this.#seq += 1;
    const nowMs = this.#clock.nowMs();
    const jobId = `trg_${String(this.#seq).padStart(6, "0")}`;
    const sleeping = delayMs > 0 || input.signalName !== undefined;
    const job: TriggerJob = {
      jobId,
      triggerType: input.triggerType,
      source: input.source,
      tenantId: input.tenantId,
      agentName: input.agentName,
      payload: { ...input.payload },
      scheduledAtMs: nowMs,
      ...(delayMs > 0 ? { wakeAtMs: nowMs + delayMs } : {}),
      ...(input.signalName !== undefined ? { signalName: input.signalName } : {}),
      status: sleeping ? "sleeping" : "pending",
    };
    this.#jobs.set(jobId, job);
    return ok(job);
  }

  deliverSignal(signalName: string): readonly TriggerJob[] {
    const woken: TriggerJob[] = [];
    for (const [id, job] of this.#jobs.entries()) {
      if (job.status === "sleeping" && job.signalName === signalName) {
        const next: TriggerJob = { ...job, status: "dispatched" };
        this.#jobs.set(id, next);
        woken.push(next);
      }
    }
    return woken;
  }

  pollDueJobs(): readonly TriggerJob[] {
    const nowMs = this.#clock.nowMs();
    const due: TriggerJob[] = [];
    for (const [id, job] of this.#jobs.entries()) {
      const timeReady = job.wakeAtMs !== undefined && nowMs >= job.wakeAtMs;
      if (job.status === "pending" || (job.status === "sleeping" && timeReady)) {
        const next: TriggerJob = { ...job, status: "dispatched" };
        this.#jobs.set(id, next);
        due.push(next);
      }
    }
    return due;
  }

  getJob(jobId: string): TriggerJob | undefined {
    return this.#jobs.get(jobId);
  }
}
