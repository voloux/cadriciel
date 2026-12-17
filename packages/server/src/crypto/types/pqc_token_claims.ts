export interface PqcTokenClaims {
  readonly sub: string;
  readonly tenantId: string;
  readonly scopes: readonly string[];
  readonly roles: readonly string[];
  readonly iat: number;
  readonly exp: number;
  readonly nbf?: number | undefined;
  readonly iss?: string | undefined;
  readonly aud?: string | readonly string[] | undefined;
  readonly jti?: string | undefined;
  readonly custom?: Readonly<Record<string, unknown>> | undefined;
}
