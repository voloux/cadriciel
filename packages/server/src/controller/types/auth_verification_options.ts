import type { AuthenticatedActor } from "../../ports/index.js";

export interface AuthVerificationOptions {
  readonly apiKeys?: Readonly<
    Record<string, { readonly actor: AuthenticatedActor; readonly tenantId: string }>
  >;
  readonly apiKeyValidator?: (
    key: string,
  ) =>
    | Promise<{ readonly actor: AuthenticatedActor; readonly tenantId: string } | null>
    | { readonly actor: AuthenticatedActor; readonly tenantId: string }
    | null;
  readonly oidcVerifier?: (
    token: string,
  ) =>
    | Promise<{ readonly actor: AuthenticatedActor; readonly tenantId: string } | null>
    | { readonly actor: AuthenticatedActor; readonly tenantId: string }
    | null;
  readonly mtlsResolver?: (
    subject: string,
  ) =>
    | Promise<{ readonly actor: AuthenticatedActor; readonly tenantId: string } | null>
    | { readonly actor: AuthenticatedActor; readonly tenantId: string }
    | null;
  readonly allowPublicTenantHeader?: boolean;
}
