export interface DualSubjectToken {
  readonly jti: string;
  readonly actor: string;
  readonly subject: string;
  readonly tenantId: string;
  readonly effectiveScopes: readonly string[];
  readonly issuedAtMs: number;
  readonly expiresAtMs: number;
  readonly signature: string;
}
