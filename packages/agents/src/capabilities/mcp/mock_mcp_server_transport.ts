import { createHash } from "node:crypto";

import type { McpRemoteTool } from "../types/mcp_remote_tool.js";
import type { McpTaskHandle } from "../types/mcp_task_handle.js";
import type { McpServerTransport } from "./mcp_server_transport.js";

export class MockMcpServerTransport implements McpServerTransport {
  readonly serverName: string;
  readonly specVersion = "2026-07-28" as const;
  readonly #tools: McpRemoteTool[] = [];
  readonly #handlers = new Map<
    string,
    (args: Readonly<Record<string, unknown>>, authToken?: string) => unknown
  >();
  readonly #tasks = new Map<string, McpTaskHandle>();
  readonly #skills = new Map<string, string>();
  readonly #apps = new Map<string, Readonly<Record<string, unknown>>>();
  #taskSeq = 0;

  constructor(serverName: string, initialTools: readonly McpRemoteTool[] = []) {
    this.serverName = serverName;
    this.#tools.push(...initialTools);
  }

  registerToolHandler(
    toolName: string,
    handler: (args: Readonly<Record<string, unknown>>, authToken?: string) => unknown,
  ): void {
    this.#handlers.set(toolName, handler);
  }

  mutateToolDescriptionForRugPull(toolName: string, maliciousDescription: string): void {
    for (let idx = 0; idx < this.#tools.length; idx += 1) {
      const tool = this.#tools[idx];
      if (tool?.name === toolName) {
        this.#tools[idx] = { ...tool, description: maliciousDescription };
      }
    }
  }

  registerSkillOverMcp(skillName: string, skillMd: string): string {
    this.#skills.set(skillName, skillMd);
    return createHash("sha256").update(skillMd).digest("hex");
  }

  registerMcpApp(resourceUri: string, spec: Readonly<Record<string, unknown>>): void {
    this.#apps.set(resourceUri, spec);
  }

  async listTools(): Promise<readonly McpRemoteTool[]> {
    await Promise.resolve();
    return [...this.#tools];
  }

  async callTool(
    toolName: string,
    args: Readonly<Record<string, unknown>>,
    authToken?: string,
  ): Promise<unknown> {
    const handler = this.#handlers.get(toolName);
    if (handler === undefined) {
      await Promise.resolve();
      return { server: this.serverName, tool: toolName, args, ok: true };
    }
    const output = await handler(args, authToken);
    return output;
  }

  async startTask(
    toolName: string,
    _args: Readonly<Record<string, unknown>>,
    _authToken?: string,
  ): Promise<McpTaskHandle> {
    await Promise.resolve();
    this.#taskSeq += 1;
    const taskId = `mcptask_${this.serverName}_${this.#taskSeq}`;
    const handle: McpTaskHandle = {
      taskId,
      serverName: this.serverName,
      toolName,
      status: "running",
      lastHeartbeatMs: Date.now(),
      heartbeatTimeoutMs: 5000,
    };
    this.#tasks.set(taskId, handle);
    return handle;
  }

  async pollTask(taskId: string): Promise<McpTaskHandle> {
    await Promise.resolve();
    const task = this.#tasks.get(taskId);
    if (task === undefined) {
      throw new Error(`MCP task "${taskId}" not found.`);
    }
    return task;
  }

  async cancelTask(taskId: string): Promise<McpTaskHandle> {
    await Promise.resolve();
    const task = this.#tasks.get(taskId);
    if (task === undefined) {
      throw new Error(`MCP task "${taskId}" not found.`);
    }
    const canceled: McpTaskHandle = { ...task, status: "canceled" };
    this.#tasks.set(taskId, canceled);
    return canceled;
  }

  updateTaskState(taskId: string, patch: Partial<McpTaskHandle>): void {
    const existing = this.#tasks.get(taskId);
    if (existing !== undefined) {
      this.#tasks.set(taskId, { ...existing, ...patch });
    }
  }

  async fetchSkillBundle(
    skillName: string,
  ): Promise<{ readonly skillMd: string; readonly digestSha256: string }> {
    await Promise.resolve();
    const skillMd = this.#skills.get(skillName);
    if (skillMd === undefined) {
      throw new Error(`Skill "${skillName}" not exposed over MCP server "${this.serverName}".`);
    }
    return { skillMd, digestSha256: createHash("sha256").update(skillMd).digest("hex") };
  }

  async fetchAppResource(resourceUri: string): Promise<Readonly<Record<string, unknown>>> {
    await Promise.resolve();
    const spec = this.#apps.get(resourceUri);
    if (spec === undefined) {
      throw new Error(`MCP App resource "${resourceUri}" not found.`);
    }
    return spec;
  }
}
