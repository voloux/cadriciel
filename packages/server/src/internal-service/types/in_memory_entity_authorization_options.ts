export interface InMemoryEntityAuthorizationOptions {
  readonly defaultEffect?: "deny" | "allow" | undefined;
  readonly enforceTenantMatch?: boolean | undefined;
  readonly tenantField?: string | undefined;
  readonly requireAuthenticatedActor?: boolean | undefined;
  readonly exposeEntityInError?: boolean | undefined;
}
