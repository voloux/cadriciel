import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { FinOpsBudgetAlert } from "../types/fin_ops_budget_alert.js";
import type { FinOpsEntry } from "../types/fin_ops_entry.js";

export class FinOpsLedger {
  readonly #entries: FinOpsEntry[] = [];
  readonly #budgetLimits = new Map<string, number>();
  readonly #alerts: FinOpsBudgetAlert[] = [];
  readonly #emittedThresholds = new Set<string>();
  readonly #clock: ClockPort;
  readonly #onAlert?: (alert: FinOpsBudgetAlert) => void;
  #seq = 0;

  constructor(options?: {
    readonly clock?: ClockPort;
    readonly onAlert?: (alert: FinOpsBudgetAlert) => void;
  }) {
    this.#clock = options?.clock ?? new SystemClock();
    if (options?.onAlert !== undefined) {
      this.#onAlert = options.onAlert;
    }
  }

  setBudgetQuota(tenantId: string, costCenter: string, limitUsd: number): void {
    this.#budgetLimits.set(`${tenantId}:${costCenter}`, limitUsd);
  }

  recordUsage(
    input: Omit<FinOpsEntry, "entryId" | "timestampIso">,
  ): Result<FinOpsEntry, AgentPlatformError> {
    const budgetKey = `${input.tenantId}:${input.costCenter}`;
    const limit = this.#budgetLimits.get(budgetKey);
    const currentSpend = this.getSpendByTenantAndCostCenter(input.tenantId, input.costCenter);
    const projected = Number((currentSpend + input.costUsd).toFixed(8));

    if (limit !== undefined && projected > limit) {
      this.#maybeEmitAlert(input.tenantId, input.costCenter, 100, projected, limit);
      return err(
        createAgentError(
          "BUDGET_EXCEEDED",
          `Hard FinOps quota exceeded for ${budgetKey}: projected $${projected.toFixed(4)} > limit $${limit.toFixed(4)}.`,
        ),
      );
    }

    this.#seq += 1;
    const entry: FinOpsEntry = {
      ...input,
      entryId: `fin_${String(this.#seq).padStart(7, "0")}`,
      timestampIso: this.#clock.nowIso(),
    };
    this.#entries.push(entry);

    if (limit !== undefined && limit > 0) {
      const pct = (projected / limit) * 100;
      if (pct >= 70) {
        this.#maybeEmitAlert(input.tenantId, input.costCenter, 70, projected, limit);
      }
      if (pct >= 90) {
        this.#maybeEmitAlert(input.tenantId, input.costCenter, 90, projected, limit);
      }
    }

    return ok(entry);
  }

  getSpendByTenantAndCostCenter(tenantId: string, costCenter: string): number {
    let total = 0;
    for (const entry of this.#entries) {
      if (entry.tenantId === tenantId && entry.costCenter === costCenter) {
        total += entry.costUsd;
      }
    }
    return Number(total.toFixed(8));
  }

  getAlerts(): readonly FinOpsBudgetAlert[] {
    return [...this.#alerts];
  }

  exportBillingFeed(format: "json" | "csv"): string {
    if (format === "json") {
      return JSON.stringify(this.#entries, null, 2);
    }
    const header =
      "entryId,tenantId,costCenter,workspaceId,agentId,runId,resourceType,quantity,costUsd,timestampIso";
    const rows = this.#entries.map(
      (entry) =>
        `${entry.entryId},${entry.tenantId},${entry.costCenter},${entry.workspaceId},${entry.agentId},${entry.runId},${entry.resourceType},${entry.quantity},${entry.costUsd},${entry.timestampIso}`,
    );
    return [header, ...rows].join("\n");
  }

  #maybeEmitAlert(
    tenantId: string,
    costCenter: string,
    thresholdPercent: 70 | 90 | 100,
    spentUsd: number,
    limitUsd: number,
  ): void {
    const key = `${tenantId}:${costCenter}:${thresholdPercent}`;
    if (this.#emittedThresholds.has(key)) {
      return;
    }
    this.#emittedThresholds.add(key);
    const alert: FinOpsBudgetAlert = {
      tenantId,
      costCenter,
      thresholdPercent,
      spentUsd,
      limitUsd,
      timestampIso: this.#clock.nowIso(),
    };
    this.#alerts.push(alert);
    this.#onAlert?.(alert);
  }
}
