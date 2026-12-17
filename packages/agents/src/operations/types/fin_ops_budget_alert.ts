export interface FinOpsBudgetAlert {
  readonly tenantId: string;
  readonly costCenter: string;
  readonly thresholdPercent: 70 | 90 | 100;
  readonly spentUsd: number;
  readonly limitUsd: number;
  readonly timestampIso: string;
}
