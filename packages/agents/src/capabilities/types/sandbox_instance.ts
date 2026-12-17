export interface SandboxInstance {
  readonly sandboxId: string;
  readonly tenantId: string;
  readonly runId: string;
  readonly computeIsolation: "firecracker-microvm" | "gvisor-gpu" | "kata-gpu";
  readonly status: "warm" | "running" | "paused" | "terminated";
  readonly bootLatencyMs: number;
  readonly workspaceFiles: Readonly<Record<string, string>>;
  readonly memoryState: Readonly<Record<string, unknown>>;
  readonly allowedDomains: readonly string[];
}
