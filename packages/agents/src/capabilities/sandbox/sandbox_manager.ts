import { performance } from "node:perf_hooks";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";
import { EgressInspectingProxy } from "./egress_inspecting_proxy.js";

import type { AgentPlatformError, ClockPort, Result } from "../../contracts/index.js";
import type { SandboxInstance } from "../types/sandbox_instance.js";
import type { SandboxSnapshot } from "../types/sandbox_snapshot.js";

export class SandboxManager {
  static readonly FORBIDDEN_HOST_ESCAPE_PATTERN =
    /(?:\/etc\/passwd|\/proc\/|\/sys\/|\/var\/run\/docker\.sock|nsenter|chroot|\.\.\/\.\.\/)/i;

  readonly #warmPool: Array<{
    readonly sandboxId: string;
    readonly computeIsolation: "firecracker-microvm" | "gvisor-gpu" | "kata-gpu";
  }> = [];
  readonly #active = new Map<
    string,
    {
      sandboxId: string;
      tenantId: string;
      runId: string;
      computeIsolation: "firecracker-microvm" | "gvisor-gpu" | "kata-gpu";
      status: "warm" | "running" | "paused" | "terminated";
      bootLatencyMs: number;
      workspaceFiles: Record<string, string>;
      memoryState: Record<string, unknown>;
      allowedDomains: readonly string[];
      defaultEgressPolicy: "deny-all" | "allow-all";
    }
  >();
  readonly #snapshots = new Map<string, SandboxSnapshot>();
  readonly #egressProxy: EgressInspectingProxy;
  readonly #clock: ClockPort;
  readonly #multiTenantProd: boolean;
  #seq = 0;

  constructor(options?: {
    readonly egressProxy?: EgressInspectingProxy;
    readonly clock?: ClockPort;
    readonly multiTenantProd?: boolean;
  }) {
    this.#egressProxy = options?.egressProxy ?? new EgressInspectingProxy();
    this.#clock = options?.clock ?? new SystemClock();
    this.#multiTenantProd = options?.multiTenantProd ?? true;
  }

  get egressProxy(): EgressInspectingProxy {
    return this.#egressProxy;
  }

  prewarmPool(
    count: number,
    computeIsolation: "firecracker-microvm" | "gvisor-gpu" | "kata-gpu" = "firecracker-microvm",
  ): number {
    for (let idx = 0; idx < count; idx += 1) {
      this.#seq += 1;
      this.#warmPool.push({
        sandboxId: `sbx_${String(this.#seq).padStart(6, "0")}`,
        computeIsolation,
      });
    }
    return this.#warmPool.length;
  }

  acquireSandbox(input: {
    readonly tenantId: string;
    readonly runId: string;
    readonly computeIsolation:
      | "firecracker-microvm"
      | "gvisor-gpu"
      | "kata-gpu"
      | "shared-container";
    readonly allowedDomains?: readonly string[];
    readonly defaultEgressPolicy?: "deny-all" | "allow-all";
  }): Result<SandboxInstance, AgentPlatformError> {
    const startMs = performance.now();
    if (input.computeIsolation === "shared-container") {
      if (this.#multiTenantProd) {
        return err(
          createAgentError(
            "SANDBOX_VIOLATION",
            "Shared-kernel standard containers MUST NOT execute untrusted agent code in multi-tenant production.",
          ),
        );
      }
      return err(
        createAgentError(
          "SANDBOX_VIOLATION",
          "Dedicated-kernel microVM or gVisor/Kata isolation is required.",
        ),
      );
    }

    const warmIdx = this.#warmPool.findIndex(
      (entry) => entry.computeIsolation === input.computeIsolation,
    );
    let sandboxId: string;
    if (warmIdx !== -1) {
      const popped = this.#warmPool.splice(warmIdx, 1)[0];
      sandboxId = popped?.sandboxId ?? `sbx_${String((this.#seq += 1)).padStart(6, "0")}`;
    } else {
      this.#seq += 1;
      sandboxId = `sbx_${String(this.#seq).padStart(6, "0")}`;
    }

    const bootLatencyMs = Number((performance.now() - startMs).toFixed(3));
    const workspaceFiles: Record<string, string> = {};
    const memoryState: Record<string, unknown> = {};
    const entry = {
      sandboxId,
      tenantId: input.tenantId,
      runId: input.runId,
      computeIsolation: input.computeIsolation,
      status: "running" as const,
      bootLatencyMs,
      workspaceFiles,
      memoryState,
      allowedDomains: [...(input.allowedDomains ?? [])],
      defaultEgressPolicy: input.defaultEgressPolicy ?? ("deny-all" as const),
    };
    this.#active.set(sandboxId, entry);
    return ok(SandboxManager.#toView(entry));
  }

  executeCommand(input: {
    readonly sandboxId: string;
    readonly command: string;
    readonly args?: Readonly<Record<string, unknown>>;
    readonly writeFile?: { readonly path: string; readonly content: string };
    readonly setMemory?: { readonly key: string; readonly value: unknown };
  }): Result<{ readonly exitCode: number; readonly stdout: string }, AgentPlatformError> {
    const sbx = this.#active.get(input.sandboxId);
    if (sbx?.status !== "running") {
      return err(
        createAgentError(
          "SANDBOX_VIOLATION",
          `Sandbox "${input.sandboxId}" is not active/running.`,
        ),
      );
    }
    if (SandboxManager.FORBIDDEN_HOST_ESCAPE_PATTERN.test(input.command)) {
      return err(
        createAgentError(
          "SANDBOX_VIOLATION",
          `Host filesystem or kernel escape attempt blocked inside microVM "${input.sandboxId}".`,
        ),
      );
    }
    if (input.writeFile !== undefined) {
      const clean = input.writeFile.path.replaceAll("\\", "/");
      if (clean.startsWith("/") || clean.includes("..")) {
        return err(
          createAgentError(
            "SANDBOX_VIOLATION",
            `Host filesystem write escape blocked: "${input.writeFile.path}".`,
          ),
        );
      }
      sbx.workspaceFiles[clean] = input.writeFile.content;
    }
    if (input.setMemory !== undefined) {
      sbx.memoryState[input.setMemory.key] = structuredClone(input.setMemory.value);
    }
    return ok({
      exitCode: 0,
      stdout: `[${sbx.computeIsolation}:${sbx.sandboxId}] executed "${input.command}"${
        input.args !== undefined ? ` args=${JSON.stringify(input.args)}` : ""
      }`,
    });
  }

  requestEgress(input: {
    readonly sandboxId: string;
    readonly url: string;
    readonly method: string;
    readonly body?: string;
  }): Result<{ readonly hostname: string; readonly sanitizedBody?: string }, AgentPlatformError> {
    const sbx = this.#active.get(input.sandboxId);
    if (sbx?.status !== "running") {
      return err(
        createAgentError("SANDBOX_VIOLATION", `Sandbox "${input.sandboxId}" is not running.`),
      );
    }
    return this.#egressProxy.inspectAndAuthorize({
      sandboxId: sbx.sandboxId,
      url: input.url,
      method: input.method,
      ...(input.body !== undefined ? { body: input.body } : {}),
      defaultPolicy: sbx.defaultEgressPolicy,
      allowedDomains: sbx.allowedDomains,
      requireTls: true,
    });
  }

  pauseAndSnapshot(
    sandboxId: string,
  ): Result<{ readonly snapshot: SandboxSnapshot; readonly pauseMs: number }, AgentPlatformError> {
    const startMs = performance.now();
    const sbx = this.#active.get(sandboxId);
    if (sbx === undefined) {
      return err(createAgentError("NOT_FOUND", `Sandbox "${sandboxId}" not found.`));
    }
    sbx.status = "paused";
    const snapshotId = `snap_${sandboxId}_${this.#snapshots.size + 1}`;
    const snapshot: SandboxSnapshot = {
      snapshotId,
      sandboxId,
      tenantId: sbx.tenantId,
      runId: sbx.runId,
      computeIsolation: sbx.computeIsolation,
      workspaceFiles: { ...sbx.workspaceFiles },
      memoryState: structuredClone(sbx.memoryState),
      allowedDomains: [...sbx.allowedDomains],
      createdAtMs: this.#clock.nowMs(),
    };
    this.#snapshots.set(snapshotId, snapshot);
    return ok({ snapshot, pauseMs: Number((performance.now() - startMs).toFixed(3)) });
  }

  resumeFromSnapshot(
    snapshotId: string,
  ): Result<{ readonly sandbox: SandboxInstance; readonly resumeMs: number }, AgentPlatformError> {
    const startMs = performance.now();
    const snapshot = this.#snapshots.get(snapshotId);
    if (snapshot === undefined) {
      return err(createAgentError("NOT_FOUND", `Sandbox snapshot "${snapshotId}" not found.`));
    }
    const resumeMs = Number((performance.now() - startMs).toFixed(3));
    const entry = {
      sandboxId: snapshot.sandboxId,
      tenantId: snapshot.tenantId,
      runId: snapshot.runId,
      computeIsolation: snapshot.computeIsolation,
      status: "running" as const,
      bootLatencyMs: resumeMs,
      workspaceFiles: { ...snapshot.workspaceFiles },
      memoryState: structuredClone(snapshot.memoryState),
      allowedDomains: [...snapshot.allowedDomains],
      defaultEgressPolicy: "deny-all" as const,
    };
    this.#active.set(snapshot.sandboxId, entry);
    return ok({ sandbox: SandboxManager.#toView(entry), resumeMs });
  }

  terminateByRun(runId: string): number {
    let terminated = 0;
    for (const sbx of this.#active.values()) {
      if (sbx.runId === runId && sbx.status !== "terminated") {
        sbx.status = "terminated";
        terminated += 1;
      }
    }
    return terminated;
  }

  getSandbox(sandboxId: string): SandboxInstance | undefined {
    const sbx = this.#active.get(sandboxId);
    return sbx === undefined ? undefined : SandboxManager.#toView(sbx);
  }

  static #toView(entry: {
    readonly sandboxId: string;
    readonly tenantId: string;
    readonly runId: string;
    readonly computeIsolation: "firecracker-microvm" | "gvisor-gpu" | "kata-gpu";
    readonly status: "warm" | "running" | "paused" | "terminated";
    readonly bootLatencyMs: number;
    readonly workspaceFiles: Record<string, string>;
    readonly memoryState: Record<string, unknown>;
    readonly allowedDomains: readonly string[];
  }): SandboxInstance {
    return {
      sandboxId: entry.sandboxId,
      tenantId: entry.tenantId,
      runId: entry.runId,
      computeIsolation: entry.computeIsolation,
      status: entry.status,
      bootLatencyMs: entry.bootLatencyMs,
      workspaceFiles: { ...entry.workspaceFiles },
      memoryState: structuredClone(entry.memoryState),
      allowedDomains: [...entry.allowedDomains],
    };
  }
}
