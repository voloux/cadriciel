export interface PqcTokenClaims {
  readonly sub: string;
  readonly tenantId: string;
  readonly scopes: readonly string[];
  readonly roles: readonly string[];
  readonly iat: number;
  readonly exp: number;
  readonly jti?: string;
  readonly custom?: Readonly<Record<string, unknown>>;
}
