import type { SideEffectClass } from "../../contracts/index.js";

export interface McpServerRegistration {
  readonly name: string;
  readonly transport: "streamable-http" | "stdio-sandbox";
  readonly specVersion: "2026-07-28";
  readonly authMode: "workload-identity" | "per-user-oauth";
  readonly tasksExtensionEnabled: boolean;
  readonly pinnedSchemaSha256: string;
  readonly allowedTools: readonly string[];
  readonly sideEffectOverrides: Readonly<Record<string, SideEffectClass>>;
  readonly quarantined: boolean;
  readonly quarantineReason?: string;
}
