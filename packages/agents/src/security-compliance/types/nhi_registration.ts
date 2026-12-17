export interface NhiRegistration {
  readonly nhiId: string;
  readonly agentName: string;
  readonly tenantId: string;
  readonly leastAgencyScopes: readonly string[];
  readonly issuedAtMs: number;
  readonly active: boolean;
}
