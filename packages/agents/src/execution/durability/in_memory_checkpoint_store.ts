import type { CheckpointStore } from "../types/checkpoint_store.js";
import type { RunCheckpoint } from "../types/run_checkpoint.js";

export class InMemoryCheckpointStore implements CheckpointStore {
  readonly #historyByRun = new Map<string, RunCheckpoint[]>();

  async save(checkpoint: RunCheckpoint): Promise<void> {
    await Promise.resolve();
    const list = this.#historyByRun.get(checkpoint.runId) ?? [];
    list.push(structuredClone(checkpoint));
    this.#historyByRun.set(checkpoint.runId, list);
  }

  async loadLatest(runId: string): Promise<RunCheckpoint | null> {
    await Promise.resolve();
    const list = this.#historyByRun.get(runId);
    if (list === undefined || list.length === 0) {
      return null;
    }
    const latest = list.at(-1);
    return latest === undefined ? null : structuredClone(latest);
  }

  async loadHistory(runId: string): Promise<readonly RunCheckpoint[]> {
    await Promise.resolve();
    const list = this.#historyByRun.get(runId) ?? [];
    return list.map((entry) => structuredClone(entry));
  }

  listRunIds(): readonly string[] {
    return [...this.#historyByRun.keys()];
  }
}
