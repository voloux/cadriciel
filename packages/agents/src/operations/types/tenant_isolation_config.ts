export interface TenantIsolationConfig {
  readonly tenantId: string;
  readonly tier: "pooled-logical" | "dedicated-data-plane" | "air-gapped-sovereign";
  readonly cmekKeyId?: string;
  readonly dedicatedStoreNamespace?: string;
  readonly vpcEndpointId?: string;
}
