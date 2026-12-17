import type { AuthenticatedActor } from "../../ports/index.js";

export type EntityAuthorizationPredicate = (input: {
  readonly actor: AuthenticatedActor | null;
  readonly tenantId: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly resource: unknown;
}) => Promise<boolean> | boolean;
