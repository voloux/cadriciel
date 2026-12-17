import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

import type { ContractAuthPolicy } from "../../api-contract/index.js";
import type { AuthenticatedActor } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class AuthzEvaluator {
  static async evaluate(input: {
    readonly policy: ContractAuthPolicy | undefined;
    readonly actor: AuthenticatedActor | null | undefined;
    readonly tenantId: string | null;
    readonly customAuthorize?: () => Promise<boolean> | boolean;
    readonly exposeAuthzDetails?: boolean;
  }): Promise<Result<void, PlatformFault>> {
    const exposeDetails = input.exposeAuthzDetails ?? true;

    if (input.policy?.required === true) {
      if (input.actor === null || input.actor === undefined) {
        return err(authorizationFault("UNAUTHENTICATED", "Authenticated actor is required."));
      }
      const requiredScopes = input.policy.scopes ?? [];
      for (const scope of requiredScopes) {
        if (!input.actor.scopes.includes(scope)) {
          return err(
            authorizationFault(
              "INSUFFICIENT_SCOPE",
              exposeDetails ? `Missing required scope "${scope}".` : "Insufficient scope.",
            ),
          );
        }
      }
      const requiredRoles = input.policy.roles ?? [];
      if (requiredRoles.length > 0) {
        const hasRole = requiredRoles.some((role) => input.actor?.roles.includes(role) === true);
        if (!hasRole) {
          return err(
            authorizationFault(
              "INSUFFICIENT_ROLE",
              exposeDetails
                ? `Actor lacks one of the required roles [${requiredRoles.join(", ")}].`
                : "Insufficient role.",
            ),
          );
        }
      }
    }

    if (input.customAuthorize !== undefined) {
      try {
        const allowed = await input.customAuthorize();
        if (!allowed) {
          return err(
            authorizationFault("FORBIDDEN", "Attribute-based authorization policy denied access."),
          );
        }
      } catch {
        return err(
          authorizationFault("FORBIDDEN", "Attribute-based authorization evaluation failed."),
        );
      }
    }

    return ok(undefined);
  }
}
