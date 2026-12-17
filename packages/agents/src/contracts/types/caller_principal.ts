export interface CallerPrincipal {
  readonly tenantId: string;
  readonly userId: string;
  readonly groups: readonly string[];
  readonly roles: readonly string[];
  readonly scopes: readonly string[];
}
