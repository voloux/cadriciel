import { createHash } from "node:crypto";

import type { ToolExecutionResult } from "../../contracts/index.js";

export class IdempotencyLedger {
  readonly #committed = new Map<string, ToolExecutionResult>();
  readonly #inFlightNonIdempotent = new Set<string>();

  static deriveKey(input: {
    readonly tenantId: string;
    readonly runId: string;
    readonly stepIndex: number;
    readonly toolCallId: string;
  }): string {
    return createHash("sha256")
      .update(`${input.tenantId}:${input.runId}:${input.stepIndex}:${input.toolCallId}`)
      .digest("hex");
  }

  getCommitted(key: string): ToolExecutionResult | undefined {
    const found = this.#committed.get(key);
    return found === undefined ? undefined : structuredClone(found);
  }

  markDispatchedNonIdempotent(key: string): void {
    this.#inFlightNonIdempotent.add(key);
  }

  needsHumanReconciliation(key: string): boolean {
    return this.#inFlightNonIdempotent.has(key) && !this.#committed.has(key);
  }

  commit(key: string, result: ToolExecutionResult): void {
    this.#inFlightNonIdempotent.delete(key);
    this.#committed.set(key, structuredClone(result));
  }
}
