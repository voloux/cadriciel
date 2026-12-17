import { defaultAmbientContext } from "../../execution-context/index.js";

import type { AmbientContextStore, ExecutionContextFrame } from "../../execution-context/index.js";
import type { DiBinding } from "../types/di_binding.js";
import type { DiGraphValidationResult } from "../types/di_graph_validation_result.js";
import type { InjectionToken } from "../types/injection_token.js";

export class DiContainer {
  readonly #bindings = new Map<symbol, DiBinding>();
  readonly #singletons = new Map<symbol, unknown>();
  readonly #requestScopes = new WeakMap<ExecutionContextFrame, Map<symbol, unknown>>();
  readonly #ambientContext: AmbientContextStore;
  #frozen = false;
  #topologicalSymbols: symbol[] = [];

  constructor(ambientContext: AmbientContextStore = defaultAmbientContext) {
    this.#ambientContext = ambientContext;
  }

  register<TValue>(binding: DiBinding<TValue>): void {
    if (this.#frozen) {
      throw new Error(`Cannot register "${binding.token.name}" after DI container is frozen.`);
    }
    const isExpected = (_val: unknown): _val is TValue => binding.token.name.length > 0;
    const stored: DiBinding = {
      token: binding.token,
      lifecycle: binding.lifecycle,
      ...(binding.dependencies === undefined ? {} : { dependencies: binding.dependencies }),
      factory: (resolve) => binding.factory(resolve),
      ...(binding.dispose === undefined
        ? {}
        : {
            dispose: async (instance: unknown): Promise<void> => {
              if (isExpected(instance)) {
                await binding.dispose?.(instance);
              }
            },
          }),
    };
    this.#bindings.set(binding.token.id, stored);
  }

  override<TValue>(token: InjectionToken<TValue>, value: TValue): void {
    if (this.#frozen) {
      throw new Error(`Cannot override "${token.name}" after DI container is frozen.`);
    }
    this.register({ token, lifecycle: "singleton", factory: () => value });
  }

  has(token: InjectionToken): boolean {
    return this.#bindings.has(token.id);
  }

  validateGraph(): DiGraphValidationResult {
    const errors: string[] = [];
    const visited = new Set<symbol>();
    const activeStack: symbol[] = [];
    const activeSet = new Set<symbol>();
    const ordered: symbol[] = [];

    const visit = (tokenId: symbol): void => {
      if (visited.has(tokenId)) {
        return;
      }
      const binding = this.#bindings.get(tokenId);
      if (binding === undefined) {
        return;
      }
      activeStack.push(tokenId);
      activeSet.add(tokenId);

      for (const depToken of binding.dependencies ?? []) {
        const depBinding = this.#bindings.get(depToken.id);
        if (depBinding === undefined) {
          errors.push(`Missing dependency "${depToken.name}" required by "${binding.token.name}".`);
          continue;
        }
        if (binding.lifecycle === "singleton" && depBinding.lifecycle === "requestScoped") {
          errors.push(
            `Invalid lifecycle capture: singleton "${binding.token.name}" cannot depend on requestScoped "${depToken.name}".`,
          );
        }
        if (activeSet.has(depToken.id)) {
          const cycleStart = activeStack.indexOf(depToken.id);
          const cycleNames = [
            ...activeStack
              .slice(cycleStart)
              .map((sym) => this.#bindings.get(sym)?.token.name ?? sym.description ?? "unknown"),
            depToken.name,
          ];
          errors.push(`Circular dependency detected: ${cycleNames.join(" -> ")}.`);
          continue;
        }
        visit(depToken.id);
      }

      activeStack.pop();
      activeSet.delete(tokenId);
      visited.add(tokenId);
      ordered.push(tokenId);
    };

    for (const tokenId of this.#bindings.keys()) {
      visit(tokenId);
    }

    this.#topologicalSymbols = ordered;
    return {
      valid: errors.length === 0,
      errors,
      topologicalOrder: ordered.map(
        (sym) => this.#bindings.get(sym)?.token.name ?? sym.description ?? "unknown",
      ),
    };
  }

  freeze(): void {
    const validation = this.validateGraph();
    if (!validation.valid) {
      throw new Error(`DI graph validation failed:\n- ${validation.errors.join("\n- ")}`);
    }
    this.#frozen = true;
  }

  resolve<TValue>(token: InjectionToken<TValue>): TValue {
    const binding = this.#bindings.get(token.id);
    if (binding === undefined) {
      throw new Error(`Unregistered DI token "${token.name}".`);
    }
    const isResolved = (_val: unknown): _val is TValue => token.name.length > 0;

    if (binding.lifecycle === "singleton") {
      if (this.#singletons.has(token.id)) {
        const existing = this.#singletons.get(token.id);
        if (isResolved(existing)) {
          return existing;
        }
      }
      const created = binding.factory((dep) => this.resolve(dep));
      this.#singletons.set(token.id, created);
      if (isResolved(created)) {
        return created;
      }
    }

    if (binding.lifecycle === "requestScoped") {
      const frame = this.#ambientContext.getCurrent();
      if (frame === undefined) {
        throw new Error(
          `Cannot resolve requestScoped token "${token.name}" outside an active Ambient Execution Context.`,
        );
      }
      let scopeMap = this.#requestScopes.get(frame);
      if (scopeMap === undefined) {
        scopeMap = new Map<symbol, unknown>();
        this.#requestScopes.set(frame, scopeMap);
      }
      if (scopeMap.has(token.id)) {
        const existing = scopeMap.get(token.id);
        if (isResolved(existing)) {
          return existing;
        }
      }
      const created = binding.factory((dep) => this.resolve(dep));
      scopeMap.set(token.id, created);
      if (isResolved(created)) {
        return created;
      }
    }

    const transientValue = binding.factory((dep) => this.resolve(dep));
    if (isResolved(transientValue)) {
      return transientValue;
    }
    throw new Error(`Failed to resolve DI token "${token.name}".`);
  }

  async dispose(): Promise<void> {
    if (this.#topologicalSymbols.length === 0) {
      this.validateGraph();
    }
    const disposalOrder = this.#topologicalSymbols.toReversed();
    await disposalOrder.reduce<Promise<void>>(async (chain, sym) => {
      await chain;
      const binding = this.#bindings.get(sym);
      const instance = this.#singletons.get(sym);
      if (binding?.dispose !== undefined && instance !== undefined) {
        await binding.dispose(instance);
      }
    }, Promise.resolve());
    this.#singletons.clear();
  }
}
