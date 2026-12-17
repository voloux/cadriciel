export interface DocumentAcl {
  readonly tenantId: string;
  readonly allowedUsers: readonly string[];
  readonly allowedGroups: readonly string[];
  readonly allowedRoles: readonly string[];
  readonly isPublicWithinTenant?: boolean;
}
