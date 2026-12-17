export interface McpSecurityAlert {
  readonly serverName: string;
  readonly severity: "high" | "critical";
  readonly reason: string;
  readonly expectedSha256: string;
  readonly observedSha256: string;
  readonly timestampIso: string;
}
