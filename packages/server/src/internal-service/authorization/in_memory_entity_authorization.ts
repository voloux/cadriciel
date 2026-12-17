import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

import type { AuthenticatedActor, EntityAuthorizationPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { EntityAuthorizationPredicate } from "../types/entity_authorization_predicate.js";
import type { EntityAuthorizationRuleOptions } from "../types/entity_authorization_rule_options.js";
import type { InMemoryEntityAuthorizationOptions } from "../types/in_memory_entity_authorization_options.js";

export class InMemoryEntityAuthorization implements EntityAuthorizationPort {
  static readonly #FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
    "__proto__",
    "constructor",
    "prototype",
  ]);

  readonly #defaultEffect: "deny" | "allow";
  readonly #enforceTenantMatch: boolean;
  readonly #tenantField: string;
  readonly #requireAuthenticatedActor: boolean;
  readonly #exposeEntityInError: boolean;
  readonly #rules = new Map<
    string,
    Array<{ readonly effect: "allow" | "deny"; readonly predicate: EntityAuthorizationPredicate }>
  >();

  constructor(options?: InMemoryEntityAuthorizationOptions) {
    this.#defaultEffect = options?.defaultEffect ?? "deny";
    this.#enforceTenantMatch = options?.enforceTenantMatch ?? true;
    const trimmedField = options?.tenantField?.trim();
    this.#tenantField =
      trimmedField !== undefined && trimmedField.length > 0 ? trimmedField : "tenantId";
    this.#requireAuthenticatedActor = options?.requireAuthenticatedActor ?? true;
    this.#exposeEntityInError = options?.exposeEntityInError ?? false;
  }

  registerRule(
    entityType: string,
    action: string,
    predicate: EntityAuthorizationPredicate,
    options?: EntityAuthorizationRuleOptions,
  ): void {
    const key = InMemoryEntityAuthorization.#ruleKey(entityType, action);
    const existing = this.#rules.get(key);
    const entry = { effect: options?.effect ?? "allow", predicate } as const;
    if (existing !== undefined) {
      existing.push(entry);
      return;
    }
    this.#rules.set(key, [entry]);
  }

  registerDenyRule(
    entityType: string,
    action: string,
    predicate: EntityAuthorizationPredicate,
  ): void {
    this.registerRule(entityType, action, predicate, { effect: "deny" });
  }

  unregisterRules(entityType: string, action: string): boolean {
    return this.#rules.delete(InMemoryEntityAuthorization.#ruleKey(entityType, action));
  }

  clear(): void {
    this.#rules.clear();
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

    if (this.#requireAuthenticatedActor && input.actor === null) {
      return err(this.#deniedFault(input));
    }

    if (this.#enforceTenantMatch) {
      if (input.tenantId === null || input.tenantId.trim().length === 0) {
        return err(this.#deniedFault(input));
      }
      let resourceTenant: string | undefined;
      try {
        resourceTenant = InMemoryEntityAuthorization.#readStringField(
          input.resource,
          this.#tenantField,
        );
      } catch {
        return err(this.#deniedFault(input));
      }
      if (resourceTenant !== undefined && resourceTenant !== input.tenantId) {
        return err(this.#deniedFault(input));
      }
    }

    const candidateKeys = new Set<string>([
      InMemoryEntityAuthorization.#ruleKey(input.entityType, input.action),
      InMemoryEntityAuthorization.#ruleKey(input.entityType, "*"),
      InMemoryEntityAuthorization.#ruleKey("*", input.action),
      InMemoryEntityAuthorization.#ruleKey("*", "*"),
    ]);

    const denyRules: EntityAuthorizationPredicate[] = [];
    const allowRules: EntityAuthorizationPredicate[] = [];
    for (const key of candidateKeys) {
      const rules = this.#rules.get(key);
      if (rules === undefined) {
        continue;
      }
      for (const rule of rules) {
        if (rule.effect === "deny") {
          denyRules.push(rule.predicate);
        } else {
          allowRules.push(rule.predicate);
        }
      }
    }

    const predicateInput = {
      actor: input.actor,
      tenantId: input.tenantId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      resource: input.resource,
    };

    const evaluateRule = async (
      predicate: EntityAuthorizationPredicate,
    ): Promise<Result<boolean, true>> => {
      try {
        const matched = await predicate(predicateInput);
        return ok(matched);
      } catch {
        return err(true);
      }
    };

    if (denyRules.length > 0) {
      const denyOutcomes = await Promise.all(denyRules.map(evaluateRule));
      for (const outcome of denyOutcomes) {
        if (!outcome.ok || outcome.value) {
          return err(this.#deniedFault(input));
        }
      }
    }

    if (allowRules.length === 0) {
      return this.#defaultEffect === "allow" ? ok(true) : err(this.#deniedFault(input));
    }

    const allowOutcomes = await Promise.all(allowRules.map(evaluateRule));
    let allowed = false;
    for (const outcome of allowOutcomes) {
      if (!outcome.ok) {
        return err(this.#deniedFault(input));
      }
      if (outcome.value) {
        allowed = true;
      }
    }

    if (!allowed) {
      return err(this.#deniedFault(input));
    }
    return ok(true);
  }

  #deniedFault(input: {
    readonly action: string;
    readonly entityType: string;
    readonly entityId: string;
  }): PlatformFault<"ENTITY_ACCESS_DENIED"> {
    const message = this.#exposeEntityInError
      ? `Actor is not authorized to perform "${input.action}" on ${input.entityType} "${input.entityId}".`
      : "Actor is not authorized to perform the requested action.";
    return authorizationFault("ENTITY_ACCESS_DENIED", message);
  }

  static #ruleKey(entityType: string, action: string): string {
    return `${entityType}\0${action}`;
  }

  static #readStringField(resource: unknown, fieldName: string): string | undefined {
    if (
      typeof resource !== "object" ||
      resource === null ||
      Array.isArray(resource) ||
      InMemoryEntityAuthorization.#FORBIDDEN_KEYS.has(fieldName)
    ) {
      return undefined;
    }
    const ownDescriptor = Object.getOwnPropertyDescriptor(resource, fieldName);
    if (ownDescriptor !== undefined) {
      if ("value" in ownDescriptor) {
        return typeof ownDescriptor.value === "string" ? ownDescriptor.value : undefined;
      }
      if (ownDescriptor.get !== undefined) {
        const value: unknown = ownDescriptor.get.call(resource);
        return typeof value === "string" ? value : undefined;
      }
    }
    let proto: unknown = Object.getPrototypeOf(resource);
    while (proto !== null && proto !== Object.prototype && typeof proto === "object") {
      const descriptor = Object.getOwnPropertyDescriptor(proto, fieldName);
      if (descriptor !== undefined) {
        if (descriptor.get !== undefined) {
          const value: unknown = descriptor.get.call(resource);
          return typeof value === "string" ? value : undefined;
        }
        return typeof descriptor.value === "string" ? descriptor.value : undefined;
      }
      proto = Object.getPrototypeOf(proto);
    }
    return undefined;
  }
}
