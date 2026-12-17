import type { McpRemoteTool } from "../types/mcp_remote_tool.js";
import type { McpTaskHandle } from "../types/mcp_task_handle.js";

export interface McpServerTransport {
  readonly serverName: string;
  readonly specVersion: "2026-07-28";
  readonly listTools: () => Promise<readonly McpRemoteTool[]>;
  readonly callTool: (
    toolName: string,
    args: Readonly<Record<string, unknown>>,
    authToken?: string,
  ) => Promise<unknown>;
  readonly startTask?: (
    toolName: string,
    args: Readonly<Record<string, unknown>>,
    authToken?: string,
  ) => Promise<McpTaskHandle>;
  readonly pollTask?: (taskId: string) => Promise<McpTaskHandle>;
  readonly cancelTask?: (taskId: string) => Promise<McpTaskHandle>;
  readonly fetchSkillBundle?: (
    skillName: string,
  ) => Promise<{ readonly skillMd: string; readonly digestSha256: string }>;
  readonly fetchAppResource?: (resourceUri: string) => Promise<Readonly<Record<string, unknown>>>;
}
