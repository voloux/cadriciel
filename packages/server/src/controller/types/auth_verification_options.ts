import type { AuthenticatedActor } from "../../ports/index.js";

export interface AuthVerificationOptions {
  readonly apiKeys?: Readonly<
    Record<string, { readonly actor: AuthenticatedActor; readonly tenantId: string }>
  >;
  readonly oidcVerifier?: (
    token: string,
  ) => Promise<{ readonly actor: AuthenticatedActor; readonly tenantId: string } | null>;
  readonly mtlsResolver?: (
    subject: string,
  ) => { readonly actor: AuthenticatedActor; readonly tenantId: string } | null;
}
