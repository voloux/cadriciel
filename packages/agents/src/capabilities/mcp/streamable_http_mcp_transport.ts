import type { McpRemoteTool } from "../types/mcp_remote_tool.js";
import type { McpServerTransport } from "./mcp_server_transport.js";

export class StreamableHttpMcpTransport implements McpServerTransport {
  readonly serverName: string;
  readonly specVersion = "2026-07-28" as const;
  readonly #endpointUrl: string;
  readonly #fetchImpl: typeof fetch;
  #rpcId = 0;

  constructor(options: {
    readonly serverName: string;
    readonly endpointUrl: string;
    readonly fetchImpl?: typeof fetch;
  }) {
    this.serverName = options.serverName;
    this.#endpointUrl = options.endpointUrl;
    this.#fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  async listTools(): Promise<readonly McpRemoteTool[]> {
    const result = await this.#jsonRpc("tools/list", {});
    const rec = StreamableHttpMcpTransport.#asRecord(result);
    const rawTools = Array.isArray(rec["tools"]) ? rec["tools"] : [];
    const tools: McpRemoteTool[] = [];
    for (const item of rawTools) {
      const t = StreamableHttpMcpTransport.#asRecord(item);
      if (typeof t["name"] === "string" && typeof t["description"] === "string") {
        tools.push({
          name: t["name"],
          description: t["description"],
          inputSchema: StreamableHttpMcpTransport.#asRecord(t["inputSchema"]),
        });
      }
    }
    return tools;
  }

  async callTool(
    toolName: string,
    args: Readonly<Record<string, unknown>>,
    authToken?: string,
  ): Promise<unknown> {
    const result = await this.#jsonRpc(
      "tools/call",
      { name: toolName, arguments: args },
      authToken,
    );
    return result;
  }

  async #jsonRpc(
    method: string,
    params: Readonly<Record<string, unknown>>,
    authToken?: string,
  ): Promise<unknown> {
    this.#rpcId += 1;
    const response = await this.#fetchImpl(this.#endpointUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "mcp-protocol-version": this.specVersion,
        ...(authToken !== undefined ? { authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: this.#rpcId, method, params }),
    });
    if (!response.ok) {
      const error = new Error(
        `MCP server "${this.serverName}" JSON-RPC "${method}" failed with HTTP ${response.status}.`,
      );
      Object.assign(error, { httpStatus: response.status });
      throw error;
    }
    const payload: unknown = await response.json();
    const rec = StreamableHttpMcpTransport.#asRecord(payload);
    if ("error" in rec && rec["error"] !== undefined) {
      throw new Error(`MCP JSON-RPC error: ${JSON.stringify(rec["error"])}`);
    }
    return rec["result"];
  }

  static #asRecord(value: unknown): Readonly<Record<string, unknown>> {
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      return { ...value };
    }
    return {};
  }
}
