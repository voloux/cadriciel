import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AuthenticatedActor } from "../types/authenticated_actor.js";

export interface EntityAuthorizationPort {
  readonly authorize: (input: {
    readonly actor: AuthenticatedActor | null;
    readonly tenantId: string | null;
    readonly action: string;
    readonly entityType: string;
    readonly entityId: string;
    readonly resource: unknown;
  }) => Promise<Result<boolean, PlatformFault>>;
}
