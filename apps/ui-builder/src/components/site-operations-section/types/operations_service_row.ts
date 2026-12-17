export interface OperationsServiceRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly service: string;
  readonly region: string;
  readonly status: "Healthy" | "Deploying" | "Degraded";
  readonly latency: string;
  readonly owner: string;
}
