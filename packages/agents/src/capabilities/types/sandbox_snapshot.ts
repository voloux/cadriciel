export interface SandboxSnapshot {
  readonly snapshotId: string;
  readonly sandboxId: string;
  readonly tenantId: string;
  readonly runId: string;
  readonly computeIsolation: "firecracker-microvm" | "gvisor-gpu" | "kata-gpu";
  readonly workspaceFiles: Readonly<Record<string, string>>;
  readonly memoryState: Readonly<Record<string, unknown>>;
  readonly allowedDomains: readonly string[];
  readonly createdAtMs: number;
}
