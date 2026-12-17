import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

import type { AuthenticatedActor, EntityAuthorizationPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemoryEntityAuthorization implements EntityAuthorizationPort {
  readonly #rules = new Map<
    string,
    (input: {
      readonly actor: AuthenticatedActor | null;
      readonly tenantId: string | null;
      readonly entityId: string;
      readonly resource: unknown;
    }) => boolean
  >();

  registerRule(
    entityType: string,
    action: string,
    predicate: (input: {
      readonly actor: AuthenticatedActor | null;
      readonly tenantId: string | null;
      readonly entityId: string;
      readonly resource: unknown;
    }) => boolean,
  ): void {
    this.#rules.set(`${entityType}:${action}`, predicate);
  }

  async authorize(input: {
    readonly actor: AuthenticatedActor | null;
    readonly tenantId: string | null;
    readonly action: string;
    readonly entityType: string;
    readonly entityId: string;
    readonly resource: unknown;
  }): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    const rule = this.#rules.get(`${input.entityType}:${input.action}`);
    if (rule === undefined) {
      return ok(true);
    }
    const allowed = rule({
      actor: input.actor,
      tenantId: input.tenantId,
      entityId: input.entityId,
      resource: input.resource,
    });
    if (!allowed) {
      return err(
        authorizationFault(
          "ENTITY_ACCESS_DENIED",
          `Actor is not authorized to perform "${input.action}" on ${input.entityType} "${input.entityId}".`,
        ),
      );
    }
    return ok(true);
  }
}
