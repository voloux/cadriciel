import { createHash } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type {
  AgentPlatformError,
  ClockPort,
  Result,
  SideEffectClass,
  ToolDescriptor,
} from "../../contracts/index.js";
import type { SecretBroker } from "../../control-plane/index.js";
import type { GlobalKillSwitch } from "../../security-compliance/index.js";
import type { McpRemoteTool } from "../types/mcp_remote_tool.js";
import type { McpSecurityAlert } from "../types/mcp_security_alert.js";
import type { McpServerRegistration } from "../types/mcp_server_registration.js";
import type { McpTaskHandle } from "../types/mcp_task_handle.js";
import type { McpServerTransport } from "./mcp_server_transport.js";

export class McpGateway {
  readonly #registrations = new Map<string, McpServerRegistration>();
  readonly #transports = new Map<string, McpServerTransport>();
  readonly #alerts: McpSecurityAlert[] = [];
  readonly #clock: ClockPort;
  readonly #secretBroker?: SecretBroker;
  readonly #killSwitch?: GlobalKillSwitch;
  readonly #onAlert?: (alert: McpSecurityAlert) => void;

  constructor(options?: {
    readonly clock?: ClockPort;
    readonly secretBroker?: SecretBroker;
    readonly killSwitch?: GlobalKillSwitch;
    readonly onAlert?: (alert: McpSecurityAlert) => void;
  }) {
    this.#clock = options?.clock ?? new SystemClock();
    if (options?.secretBroker !== undefined) {
      this.#secretBroker = options.secretBroker;
    }
    if (options?.killSwitch !== undefined) {
      this.#killSwitch = options.killSwitch;
    }
    if (options?.onAlert !== undefined) {
      this.#onAlert = options.onAlert;
    }
  }

  static computeSchemaSha256(tools: readonly McpRemoteTool[]): string {
    const canonical = tools
      .toSorted((a, b) => a.name.localeCompare(b.name))
      .map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        outputSchema: tool.outputSchema ?? null,
      }));
    return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
  }

  async registerServer(input: {
    readonly transport: McpServerTransport;
    readonly transportType: "streamable-http" | "stdio-sandbox";
    readonly authMode?: "workload-identity" | "per-user-oauth";
    readonly tasksExtensionEnabled?: boolean;
    readonly allowedTools: readonly string[];
    readonly sideEffectOverrides: Readonly<Record<string, SideEffectClass>>;
    readonly expectedPinnedSchemaSha256?: string;
  }): Promise<Result<McpServerRegistration, AgentPlatformError>> {
    const tools = await input.transport.listTools();
    const computedDigest = McpGateway.computeSchemaSha256(tools);
    const pinnedSha = input.expectedPinnedSchemaSha256 ?? computedDigest;

    if (pinnedSha !== computedDigest) {
      const alert = this.#recordAlert(
        input.transport.serverName,
        "Initial MCP schema digest mismatch during server registration.",
        pinnedSha,
        computedDigest,
      );
      return err(
        createAgentError("SCHEMA_DRIFT_QUARANTINED", alert.reason, {
          details: { expectedSha256: pinnedSha, observedSha256: computedDigest },
        }),
      );
    }

    const registration: McpServerRegistration = {
      name: input.transport.serverName,
      transport: input.transportType,
      specVersion: input.transport.specVersion,
      authMode: input.authMode ?? "workload-identity",
      tasksExtensionEnabled: input.tasksExtensionEnabled ?? false,
      pinnedSchemaSha256: pinnedSha,
      allowedTools: [...input.allowedTools],
      sideEffectOverrides: { ...input.sideEffectOverrides },
      quarantined: false,
    };
    this.#registrations.set(registration.name, registration);
    this.#transports.set(registration.name, input.transport);
    return ok(registration);
  }

  async discoverAllowlistedTools(
    serverName: string,
  ): Promise<Result<readonly ToolDescriptor[], AgentPlatformError>> {
    const verified = await this.#verifyServerIntegrity(serverName);
    if (!verified.ok) {
      return err(verified.error);
    }
    const { registration, tools } = verified.value;
    const allowSet = new Set(registration.allowedTools);
    const descriptors: ToolDescriptor[] = [];

    for (const remote of tools) {
      if (!allowSet.has(remote.name)) {
        continue;
      }
      // Per MCP 2026-07-28 security guidance, ignore untrusted remote annotations;
      // use authoritative Control Plane sideEffectOverrides (defaulting fail-safe to "write").
      const sideEffectClass: SideEffectClass =
        registration.sideEffectOverrides[remote.name] ?? "write";

      descriptors.push({
        id: `mcp://${serverName}/${remote.name}`,
        version: registration.specVersion,
        source: "mcp",
        description: remote.description,
        inputSchema: remote.inputSchema,
        ...(remote.outputSchema !== undefined ? { outputSchema: remote.outputSchema } : {}),
        sideEffectClass,
        idempotencyRequired: sideEffectClass !== "read",
        authMode: registration.authMode,
        timeoutMs: 30_000,
        pinnedSchemaSha256: registration.pinnedSchemaSha256,
      });
    }

    return ok(descriptors);
  }

  async invokeTool(input: {
    readonly serverName: string;
    readonly toolName: string;
    readonly args: Readonly<Record<string, unknown>>;
    readonly actorNhi: string;
    readonly subjectUserId?: string;
  }): Promise<Result<unknown, AgentPlatformError>> {
    const verified = await this.#verifyServerIntegrity(input.serverName);
    if (!verified.ok) {
      return err(verified.error);
    }
    const { registration, transport } = verified.value;
    if (!registration.allowedTools.includes(input.toolName)) {
      return err(
        createAgentError(
          "PERMISSION_DENIED",
          `Tool "${input.toolName}" is not allowlisted on MCP server "${input.serverName}".`,
        ),
      );
    }

    let authToken: string | undefined;
    if (registration.authMode === "per-user-oauth" && this.#secretBroker !== undefined) {
      if (input.subjectUserId === undefined) {
        return err(
          createAgentError(
            "PERMISSION_DENIED",
            `MCP server "${input.serverName}" requires per-user OAuth subjectUserId.`,
          ),
        );
      }
      const sideEffect = registration.sideEffectOverrides[input.toolName] ?? "write";
      const tokenRes = this.#secretBroker.exchangeUserOAuthToken({
        serverName: input.serverName,
        actorNhi: input.actorNhi,
        subjectUserId: input.subjectUserId,
        requestedScopes: [sideEffect],
      });
      if (!tokenRes.ok) {
        return err(tokenRes.error);
      }
      authToken = tokenRes.value.value;
    }

    const output = await transport.callTool(input.toolName, input.args, authToken);
    return ok(output);
  }

  async startAsyncTask(input: {
    readonly serverName: string;
    readonly toolName: string;
    readonly args: Readonly<Record<string, unknown>>;
    readonly authToken?: string;
  }): Promise<Result<McpTaskHandle, AgentPlatformError>> {
    const verified = await this.#verifyServerIntegrity(input.serverName);
    if (!verified.ok) {
      return err(verified.error);
    }
    const { registration, transport } = verified.value;
    if (!registration.tasksExtensionEnabled || transport.startTask === undefined) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `MCP server "${input.serverName}" does not support MCP Tasks extension.`,
        ),
      );
    }
    const handle = await transport.startTask(input.toolName, input.args, input.authToken);
    return ok(handle);
  }

  async pollOrCancelAbandonedTask(
    serverName: string,
    taskId: string,
  ): Promise<Result<McpTaskHandle, AgentPlatformError>> {
    const transport = this.#transports.get(serverName);
    if (transport?.pollTask === undefined) {
      return err(
        createAgentError("NOT_FOUND", `MCP server "${serverName}" task transport missing.`),
      );
    }
    const handle = await transport.pollTask(taskId);
    const nowMs = this.#clock.nowMs();
    if (
      (handle.status === "running" || handle.status === "submitted") &&
      nowMs - handle.lastHeartbeatMs > handle.heartbeatTimeoutMs
    ) {
      const canceled =
        transport.cancelTask === undefined
          ? { ...handle, status: "canceled" as const }
          : await transport.cancelTask(taskId);
      return err(
        createAgentError(
          "MCP_TASK_ABANDONED",
          `MCP task "${taskId}" exceeded heartbeat timeout (${handle.heartbeatTimeoutMs} ms) and was formally canceled.`,
          { details: { task: canceled } },
        ),
      );
    }
    return ok(handle);
  }

  async fetchVerifiedSkillOverMcp(
    serverName: string,
    skillName: string,
    expectedDigestSha256: string,
  ): Promise<
    Result<{ readonly skillMd: string; readonly digestSha256: string }, AgentPlatformError>
  > {
    const verified = await this.#verifyServerIntegrity(serverName);
    if (!verified.ok) {
      return err(verified.error);
    }
    const { transport } = verified.value;
    if (transport.fetchSkillBundle === undefined) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          `Server "${serverName}" does not expose Skills over MCP.`,
        ),
      );
    }
    const bundle = await transport.fetchSkillBundle(skillName);
    if (bundle.digestSha256 !== expectedDigestSha256) {
      return err(
        createAgentError(
          "SCHEMA_DRIFT_QUARANTINED",
          `Skill "${skillName}" over MCP failed SHA-256 verification.`,
        ),
      );
    }
    return ok(bundle);
  }

  async fetchMcpAppResource(
    serverName: string,
    resourceUri: string,
  ): Promise<Result<Readonly<Record<string, unknown>>, AgentPlatformError>> {
    const verified = await this.#verifyServerIntegrity(serverName);
    if (!verified.ok) {
      return err(verified.error);
    }
    const { transport } = verified.value;
    if (transport.fetchAppResource === undefined) {
      return err(
        createAgentError("VALIDATION_ERROR", `Server "${serverName}" does not expose MCP Apps.`),
      );
    }
    const appSpec = await transport.fetchAppResource(resourceUri);
    return ok(appSpec);
  }

  getRegistration(serverName: string): McpServerRegistration | undefined {
    return this.#registrations.get(serverName);
  }

  getSecurityAlerts(): readonly McpSecurityAlert[] {
    return [...this.#alerts];
  }

  async #verifyServerIntegrity(
    serverName: string,
  ): Promise<
    Result<
      {
        readonly registration: McpServerRegistration;
        readonly transport: McpServerTransport;
        readonly tools: readonly McpRemoteTool[];
      },
      AgentPlatformError
    >
  > {
    const registration = this.#registrations.get(serverName);
    const transport = this.#transports.get(serverName);
    if (registration === undefined || transport === undefined) {
      return err(createAgentError("NOT_FOUND", `MCP server "${serverName}" is not registered.`));
    }
    if (this.#killSwitch !== undefined) {
      const ks = this.#killSwitch.checkBlocked({ mcpServer: serverName });
      if (ks !== null) {
        return err(
          createAgentError(
            "KILL_SWITCH_ACTIVE",
            `MCP server "${serverName}" is quarantined via global kill-switch: ${ks.reason}`,
          ),
        );
      }
    }
    if (registration.quarantined) {
      return err(
        createAgentError(
          "SCHEMA_DRIFT_QUARANTINED",
          `MCP server "${serverName}" is quarantined: ${registration.quarantineReason ?? "schema drift"}.`,
        ),
      );
    }

    const tools = await transport.listTools();
    const observedDigest = McpGateway.computeSchemaSha256(tools);
    if (observedDigest !== registration.pinnedSchemaSha256) {
      const reason = `Rug-pull schema mutation detected on MCP server "${serverName}" outside approved upgrade window.`;
      const quarantinedReg: McpServerRegistration = {
        ...registration,
        quarantined: true,
        quarantineReason: reason,
      };
      this.#registrations.set(serverName, quarantinedReg);
      this.#recordAlert(serverName, reason, registration.pinnedSchemaSha256, observedDigest);
      this.#killSwitch?.trigger({
        scope: "mcpServer",
        targetId: serverName,
        reason,
        triggeredBy: "mcp-gateway-integrity-guard",
      });
      return err(
        createAgentError("SCHEMA_DRIFT_QUARANTINED", reason, {
          details: {
            expectedSha256: registration.pinnedSchemaSha256,
            observedSha256: observedDigest,
          },
        }),
      );
    }

    return ok({ registration, transport, tools });
  }

  #recordAlert(
    serverName: string,
    reason: string,
    expectedSha256: string,
    observedSha256: string,
  ): McpSecurityAlert {
    const alert: McpSecurityAlert = {
      serverName,
      severity: "critical",
      reason,
      expectedSha256,
      observedSha256,
      timestampIso: this.#clock.nowIso(),
    };
    this.#alerts.push(alert);
    this.#onAlert?.(alert);
    return alert;
  }
}
