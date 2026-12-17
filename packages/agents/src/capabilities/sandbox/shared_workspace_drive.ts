import { createHash } from "node:crypto";

import { createAgentError, err, ok } from "../../contracts/index.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";

export class SharedWorkspaceDrive {
  readonly #workspaces = new Map<
    string,
    {
      readonly tenantId: string;
      readonly authorizedAgents: Set<string>;
      readonly files: Map<
        string,
        { readonly content: string; readonly version: number; readonly sha256: string }
      >;
    }
  >();

  createWorkspace(
    workspaceId: string,
    tenantId: string,
    authorizedAgents: readonly string[],
  ): void {
    this.#workspaces.set(workspaceId, {
      tenantId,
      authorizedAgents: new Set(authorizedAgents),
      files: new Map(),
    });
  }

  writeFile(input: {
    readonly workspaceId: string;
    readonly tenantId: string;
    readonly agentId: string;
    readonly relativePath: string;
    readonly content: string;
  }): Result<
    { readonly uri: string; readonly version: number; readonly sha256: string },
    AgentPlatformError
  > {
    const check = this.#authorize(
      input.workspaceId,
      input.tenantId,
      input.agentId,
      input.relativePath,
    );
    if (!check.ok) {
      return err(check.error);
    }
    const { workspace, cleanPath } = check.value;
    const prev = workspace.files.get(cleanPath);
    const version = (prev?.version ?? 0) + 1;
    const sha256 = createHash("sha256").update(input.content).digest("hex");
    workspace.files.set(cleanPath, { content: input.content, version, sha256 });
    return ok({
      uri: `workspace://${input.workspaceId}/${cleanPath}@v${version}`,
      version,
      sha256,
    });
  }

  readFile(input: {
    readonly workspaceId: string;
    readonly tenantId: string;
    readonly agentId: string;
    readonly relativePath: string;
  }): Result<
    { readonly content: string; readonly version: number; readonly sha256: string },
    AgentPlatformError
  > {
    const check = this.#authorize(
      input.workspaceId,
      input.tenantId,
      input.agentId,
      input.relativePath,
    );
    if (!check.ok) {
      return err(check.error);
    }
    const found = check.value.workspace.files.get(check.value.cleanPath);
    if (found === undefined) {
      return err(
        createAgentError("NOT_FOUND", `Workspace file "${check.value.cleanPath}" not found.`),
      );
    }
    return ok(found);
  }

  #authorize(
    workspaceId: string,
    tenantId: string,
    agentId: string,
    relativePath: string,
  ): Result<
    {
      readonly workspace: {
        readonly tenantId: string;
        readonly authorizedAgents: Set<string>;
        readonly files: Map<
          string,
          { readonly content: string; readonly version: number; readonly sha256: string }
        >;
      };
      readonly cleanPath: string;
    },
    AgentPlatformError
  > {
    const workspace = this.#workspaces.get(workspaceId);
    if (workspace === undefined) {
      return err(
        createAgentError("NOT_FOUND", `Shared workspace "${workspaceId}" does not exist.`),
      );
    }
    if (workspace.tenantId !== tenantId || !workspace.authorizedAgents.has(agentId)) {
      return err(
        createAgentError(
          "PERMISSION_DENIED",
          `Agent "${agentId}" is not authorized for workspace "${workspaceId}".`,
        ),
      );
    }
    const normalized = relativePath.replaceAll("\\", "/").trim();
    if (
      normalized.length === 0 ||
      normalized.startsWith("/") ||
      normalized.includes("..") ||
      normalized.includes("\0")
    ) {
      return err(
        createAgentError(
          "SANDBOX_VIOLATION",
          `Path traversal or host path escape blocked: "${relativePath}".`,
        ),
      );
    }
    return ok({ workspace, cleanPath: normalized });
  }
}
