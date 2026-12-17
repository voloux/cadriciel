import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

import type { ContractAuthPolicy } from "../../api-contract/index.js";
import type { AuthenticatedActor } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class AuthzEvaluator {
  static evaluate(input: {
    readonly policy: ContractAuthPolicy | undefined;
    readonly actor: AuthenticatedActor | null;
    readonly tenantId: string | null;
    readonly customAuthorize?: () => boolean;
  }): Result<void, PlatformFault> {
    if (input.policy === undefined || !input.policy.required) {
      return ok(undefined);
    }
    if (input.actor === null) {
      return err(authorizationFault("UNAUTHENTICATED", "Authenticated actor is required."));
    }
    const requiredScopes = input.policy.scopes ?? [];
    for (const scope of requiredScopes) {
      if (!input.actor.scopes.includes(scope)) {
        return err(authorizationFault("INSUFFICIENT_SCOPE", `Missing required scope "${scope}".`));
      }
    }
    const requiredRoles = input.policy.roles ?? [];
    if (requiredRoles.length > 0) {
      const hasRole = requiredRoles.some((role) => input.actor?.roles.includes(role) === true);
      if (!hasRole) {
        return err(
          authorizationFault(
            "INSUFFICIENT_ROLE",
            `Actor lacks one of the required roles [${requiredRoles.join(", ")}].`,
          ),
        );
      }
    }
    if (input.customAuthorize !== undefined && !input.customAuthorize()) {
      return err(
        authorizationFault("FORBIDDEN", "Attribute-based authorization policy denied access."),
      );
    }
    return ok(undefined);
  }
}
