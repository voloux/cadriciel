import { defaultAmbientContext } from "../../execution-context/index.js";

import type { AmbientContextStore, ExecutionContextFrame } from "../../execution-context/index.js";
import type { DiBinding } from "../types/di_binding.js";
import type { DiContainerOptions } from "../types/di_container_options.js";
import type { DiGraphValidationResult } from "../types/di_graph_validation_result.js";
import type { DiLifecycle } from "../types/di_lifecycle.js";
import type { DiOverrideOptions } from "../types/di_override_options.js";
import type { InjectionToken } from "../types/injection_token.js";

export class DiContainer {
  readonly #bindings = new Map<
    symbol,
    {
      readonly token: InjectionToken;
      readonly lifecycle: DiLifecycle;
      readonly dependencies: readonly InjectionToken[];
      readonly dependencyIds: ReadonlySet<symbol>;
      readonly factory: (resolve: <TDep>(token: InjectionToken<TDep>) => TDep) => unknown;
      readonly dispose?: ((instance: unknown) => Promise<void> | void) | undefined;
    }
  >();
  readonly #singletons = new Map<symbol, unknown>();
  readonly #requestScopes = new WeakMap<object, Map<symbol, unknown>>();
  readonly #activeStack: Array<{
    readonly tokenId: symbol;
    readonly tokenName: string;
    readonly lifecycle: DiLifecycle;
    readonly declaredDeps: ReadonlySet<symbol>;
  }> = [];
  readonly #ambientContext: AmbientContextStore;
  readonly #duplicateRegistrationPolicy: "overwrite" | "error";
  readonly #disallowSingletonTransientCapture: boolean;
  readonly #enforceDeclaredDependencies: boolean;
  readonly #requireFrozenForResolve: boolean;
  readonly #disposalTimeoutMs: number | undefined;
  readonly #onDisposeError: ((tokenName: string, error: unknown) => void) | undefined;
  #parent: DiContainer | undefined;
  #frozen = false;
  #disposed = false;
  #disposePromise: Promise<void> | undefined;
  #topologicalSymbols: symbol[] = [];

  constructor(
    ambientContext: AmbientContextStore = defaultAmbientContext,
    options?: DiContainerOptions,
  ) {
    if (
      options?.disposalTimeoutMs !== undefined &&
      (!Number.isFinite(options.disposalTimeoutMs) || options.disposalTimeoutMs <= 0)
    ) {
      throw new RangeError("disposalTimeoutMs must be a finite positive number.");
    }
    this.#ambientContext = ambientContext;
    this.#duplicateRegistrationPolicy = options?.duplicateRegistrationPolicy ?? "overwrite";
    this.#disallowSingletonTransientCapture = options?.disallowSingletonTransientCapture ?? false;
    this.#enforceDeclaredDependencies = options?.enforceDeclaredDependencies ?? false;
    this.#requireFrozenForResolve = options?.requireFrozenForResolve ?? false;
    this.#disposalTimeoutMs = options?.disposalTimeoutMs;
    this.#onDisposeError = options?.onDisposeError;
  }

  get isFrozen(): boolean {
    return this.#frozen;
  }

  get isDisposed(): boolean {
    return this.#disposed;
  }

  register<TValue>(binding: DiBinding<TValue>): void {
    if (this.#disposed) {
      throw new Error(`Cannot register "${binding.token.name}" after DI container is disposed.`);
    }
    if (this.#frozen) {
      throw new Error(`Cannot register "${binding.token.name}" after DI container is frozen.`);
    }
    if (this.#duplicateRegistrationPolicy === "error" && this.#bindings.has(binding.token.id)) {
      throw new Error(`Duplicate DI registration for token "${binding.token.name}".`);
    }
    this.#setBinding(binding);
  }

  override<TValue>(
    token: InjectionToken<TValue>,
    valueOrFactory: TValue | ((resolve: <TDep>(depToken: InjectionToken<TDep>) => TDep) => TValue),
    optionsOrDispose?: DiOverrideOptions<TValue> | ((instance: TValue) => Promise<void> | void),
  ): void {
    if (this.#disposed) {
      throw new Error(`Cannot override "${token.name}" after DI container is disposed.`);
    }
    if (this.#frozen) {
      throw new Error(`Cannot override "${token.name}" after DI container is frozen.`);
    }
    const options: DiOverrideOptions<TValue> =
      typeof optionsOrDispose === "function"
        ? { dispose: optionsOrDispose }
        : (optionsOrDispose ?? {});
    const factory: (resolve: <TDep>(depToken: InjectionToken<TDep>) => TDep) => TValue =
      DiContainer.#isFactory(valueOrFactory) ? valueOrFactory : () => valueOrFactory;

    this.#setBinding({
      token,
      lifecycle: options.lifecycle ?? "singleton",
      ...(options.dependencies === undefined ? {} : { dependencies: options.dependencies }),
      factory,
      ...(options.dispose === undefined ? {} : { dispose: options.dispose }),
    });
  }

  has(token: InjectionToken): boolean {
    return this.#bindings.has(token.id) || (this.#parent?.has(token) ?? false);
  }

  validateGraph(): DiGraphValidationResult {
    const effectiveBindings = this.#collectEffectiveBindings();
    const errors: string[] = [];
    const visited = new Set<symbol>();
    const activeStack: symbol[] = [];
    const activeSet = new Set<symbol>();
    const ordered: symbol[] = [];

    const visit = (tokenId: symbol): void => {
      if (visited.has(tokenId)) {
        return;
      }
      const binding = effectiveBindings.get(tokenId);
      if (binding === undefined) {
        return;
      }
      activeStack.push(tokenId);
      activeSet.add(tokenId);

      for (const depToken of binding.dependencies) {
        const depBinding = effectiveBindings.get(depToken.id);
        if (depBinding === undefined) {
          errors.push(`Missing dependency "${depToken.name}" required by "${binding.token.name}".`);
          continue;
        }
        if (activeSet.has(depToken.id)) {
          const cycleStart = activeStack.indexOf(depToken.id);
          const cycleNames = [
            ...activeStack
              .slice(cycleStart)
              .map((sym) => effectiveBindings.get(sym)?.token.name ?? sym.description ?? "unknown"),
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

    for (const tokenId of effectiveBindings.keys()) {
      visit(tokenId);
    }

    for (const root of effectiveBindings.values()) {
      if (root.lifecycle !== "singleton") {
        continue;
      }
      const seenFromRoot = new Set<symbol>([root.token.id]);
      const reportedTargets = new Set<symbol>();

      const dfsCaptive = (currentId: symbol, path: readonly string[]): void => {
        const currentBinding = effectiveBindings.get(currentId);
        if (currentBinding === undefined) {
          return;
        }
        for (const depToken of currentBinding.dependencies) {
          const depBinding = effectiveBindings.get(depToken.id);
          if (depBinding === undefined) {
            continue;
          }
          const isRequestScopedCapture = depBinding.lifecycle === "requestScoped";
          const isTransientCapture =
            this.#disallowSingletonTransientCapture && depBinding.lifecycle === "transient";
          if ((isRequestScopedCapture || isTransientCapture) && !reportedTargets.has(depToken.id)) {
            reportedTargets.add(depToken.id);
            const targetKind = depBinding.lifecycle;
            if (path.length === 1) {
              errors.push(
                `Invalid lifecycle capture: singleton "${root.token.name}" cannot depend on ${targetKind} "${depToken.name}".`,
              );
            } else {
              errors.push(
                `Invalid lifecycle capture: singleton "${root.token.name}" transitively depends on ${targetKind} "${depToken.name}" via ${[...path, depToken.name].join(" -> ")}.`,
              );
            }
          }
          if (!seenFromRoot.has(depToken.id)) {
            seenFromRoot.add(depToken.id);
            dfsCaptive(depToken.id, [...path, depToken.name]);
          }
        }
      };

      dfsCaptive(root.token.id, [root.token.name]);
    }

    this.#topologicalSymbols = ordered.filter((sym) => this.#bindings.has(sym));
    return {
      valid: errors.length === 0,
      errors,
      topologicalOrder: ordered.map(
        (sym) => effectiveBindings.get(sym)?.token.name ?? sym.description ?? "unknown",
      ),
    };
  }

  freeze(): void {
    if (this.#disposed) {
      throw new Error("Cannot freeze DI container after it has been disposed.");
    }
    const validation = this.validateGraph();
    if (!validation.valid) {
      throw new Error(`DI graph validation failed:\n- ${validation.errors.join("\n- ")}`);
    }
    this.#frozen = true;
  }

  resolve<TValue>(token: InjectionToken<TValue>): TValue {
    return this.#resolveWithCallerStack(token, this.#activeStack);
  }

  async resolveAsync<TValue>(token: InjectionToken<TValue>): Promise<Awaited<TValue>> {
    const resolved = this.resolve(token);
    return await resolved;
  }

  tryResolve<TValue>(token: InjectionToken<TValue>): TValue | undefined {
    if (this.#disposed) {
      throw new Error(`Cannot resolve "${token.name}" after DI container has been disposed.`);
    }
    if (this.#requireFrozenForResolve && !this.#frozen) {
      throw new Error(`Cannot resolve "${token.name}" before DI container is frozen.`);
    }
    if (!this.has(token)) {
      return undefined;
    }
    return this.resolve(token);
  }

  createChild(options?: DiContainerOptions): DiContainer {
    const child = new DiContainer(this.#ambientContext, {
      duplicateRegistrationPolicy:
        options?.duplicateRegistrationPolicy ?? this.#duplicateRegistrationPolicy,
      disallowSingletonTransientCapture:
        options?.disallowSingletonTransientCapture ?? this.#disallowSingletonTransientCapture,
      enforceDeclaredDependencies:
        options?.enforceDeclaredDependencies ?? this.#enforceDeclaredDependencies,
      requireFrozenForResolve: options?.requireFrozenForResolve ?? this.#requireFrozenForResolve,
      disposalTimeoutMs: options?.disposalTimeoutMs ?? this.#disposalTimeoutMs,
      onDisposeError: options?.onDisposeError ?? this.#onDisposeError,
    });
    child.#parent = this;
    return child;
  }

  async disposeRequestScope(frame?: ExecutionContextFrame): Promise<void> {
    const targetFrame = frame ?? this.#ambientContext.getCurrent();
    if (targetFrame === undefined) {
      return;
    }
    const scopeKey = targetFrame.requestScopeKey ?? targetFrame;
    const scopeMap = this.#requestScopes.get(scopeKey);
    if (scopeMap === undefined) {
      return;
    }
    this.#requestScopes.delete(scopeKey);
    const entries = [...scopeMap.entries()].toReversed();
    scopeMap.clear();

    const failures: Array<{ readonly tokenName: string; readonly error: unknown }> = [];
    await entries.reduce<Promise<void>>(async (chain, [sym, instance]) => {
      await chain;
      const binding = this.#bindings.get(sym);
      if (binding?.dispose === undefined || instance === undefined) {
        return;
      }
      await this.#runSingleDisposer(binding.token.name, binding.dispose, instance, failures);
    }, Promise.resolve());

    if (failures.length > 0 && this.#onDisposeError === undefined) {
      const names = failures.map((entry) => entry.tokenName).join(", ");
      throw new AggregateError(
        failures.map((entry) => entry.error),
        `DI request scope disposal failed for: ${names}.`,
      );
    }
  }

  async dispose(): Promise<void> {
    this.#disposePromise ??= this.#performDispose();
    return this.#disposePromise;
  }

  #setBinding<TValue>(binding: DiBinding<TValue>): void {
    const dependencies = binding.dependencies ?? [];
    const dependencyIds = new Set<symbol>(dependencies.map((dep) => dep.id));
    const stored = {
      token: binding.token,
      lifecycle: binding.lifecycle,
      dependencies,
      dependencyIds,
      factory: (resolve: <TDep>(token: InjectionToken<TDep>) => TDep): unknown =>
        binding.factory(resolve),
      ...(binding.dispose === undefined
        ? {}
        : {
            dispose: async (instance: unknown): Promise<void> => {
              DiContainer.#assertBoundValue(binding.token, instance);
              await binding.dispose?.(instance);
            },
          }),
    };
    this.#bindings.set(binding.token.id, stored);
    this.#singletons.delete(binding.token.id);
    this.#topologicalSymbols = [];
  }

  #resolveWithCallerStack<TValue>(
    token: InjectionToken<TValue>,
    callerStack: ReadonlyArray<{
      readonly tokenId: symbol;
      readonly tokenName: string;
      readonly lifecycle: DiLifecycle;
      readonly declaredDeps: ReadonlySet<symbol>;
    }>,
  ): TValue {
    if (this.#disposed) {
      throw new Error(`Cannot resolve "${token.name}" after DI container has been disposed.`);
    }
    if (this.#requireFrozenForResolve && !this.#frozen) {
      throw new Error(`Cannot resolve "${token.name}" before DI container is frozen.`);
    }

    const ownBinding = this.#bindings.get(token.id);
    if (ownBinding === undefined) {
      if (this.#parent !== undefined) {
        return this.#parent.#resolveWithCallerStack(token, callerStack);
      }
      throw new Error(`Unregistered DI token "${token.name}".`);
    }

    if (callerStack.length > 0) {
      const cycleIndex = callerStack.findIndex((entry) => entry.tokenId === token.id);
      if (cycleIndex !== -1) {
        const cycleNames = [
          ...callerStack.slice(cycleIndex).map((entry) => entry.tokenName),
          token.name,
        ];
        throw new Error(`Circular dependency detected at runtime: ${cycleNames.join(" -> ")}.`);
      }

      if (this.#enforceDeclaredDependencies) {
        const immediateParent = callerStack.at(-1);
        if (immediateParent !== undefined && !immediateParent.declaredDeps.has(token.id)) {
          throw new Error(
            `Undeclared dependency "${token.name}" resolved by "${immediateParent.tokenName}".`,
          );
        }
      }

      const singletonAncestor = callerStack.find((entry) => entry.lifecycle === "singleton");
      if (singletonAncestor !== undefined) {
        if (ownBinding.lifecycle === "requestScoped") {
          throw new Error(
            `Invalid lifecycle capture at runtime: singleton "${singletonAncestor.tokenName}" cannot resolve requestScoped "${token.name}".`,
          );
        }
        if (this.#disallowSingletonTransientCapture && ownBinding.lifecycle === "transient") {
          throw new Error(
            `Invalid lifecycle capture at runtime: singleton "${singletonAncestor.tokenName}" cannot resolve transient "${token.name}".`,
          );
        }
      }
    }

    if (ownBinding.lifecycle === "singleton" && this.#singletons.has(token.id)) {
      const existing = this.#singletons.get(token.id);
      DiContainer.#assertBoundValue(token, existing);
      return existing;
    }

    let requestScopeMap: Map<symbol, unknown> | undefined;
    if (ownBinding.lifecycle === "requestScoped") {
      const frame = this.#ambientContext.getCurrent();
      if (frame === undefined) {
        throw new Error(
          `Cannot resolve requestScoped token "${token.name}" outside an active Ambient Execution Context.`,
        );
      }
      const scopeKey = frame.requestScopeKey ?? frame;
      requestScopeMap = this.#requestScopes.get(scopeKey);
      if (requestScopeMap === undefined) {
        requestScopeMap = new Map<symbol, unknown>();
        this.#requestScopes.set(scopeKey, requestScopeMap);
      }
      if (requestScopeMap.has(token.id)) {
        const existing = requestScopeMap.get(token.id);
        DiContainer.#assertBoundValue(token, existing);
        return existing;
      }
    }

    const nextEntry = {
      tokenId: token.id,
      tokenName: token.name,
      lifecycle: ownBinding.lifecycle,
      declaredDeps: ownBinding.dependencyIds,
    };
    const isUsingOwnStack = callerStack === this.#activeStack;
    const effectiveStack = isUsingOwnStack ? this.#activeStack : [...callerStack, nextEntry];
    if (isUsingOwnStack) {
      this.#activeStack.push(nextEntry);
    }

    let created: unknown;
    try {
      created = ownBinding.factory((dep) => this.#resolveWithCallerStack(dep, effectiveStack));
    } finally {
      if (isUsingOwnStack) {
        this.#activeStack.pop();
      }
    }

    if (ownBinding.lifecycle === "singleton") {
      this.#singletons.set(token.id, created);
      this.#evictOnRejection(this.#singletons, token.id, created);
    } else if (ownBinding.lifecycle === "requestScoped" && requestScopeMap !== undefined) {
      requestScopeMap.set(token.id, created);
      this.#evictOnRejection(requestScopeMap, token.id, created);
    }

    DiContainer.#assertBoundValue(token, created);
    return created;
  }

  async #performDispose(): Promise<void> {
    this.#disposed = true;
    this.#topologicalSymbols = this.#computeOwnTopologicalOrder();
    const disposalOrder = this.#topologicalSymbols.toReversed();
    const failures: Array<{ readonly tokenName: string; readonly error: unknown }> = [];

    try {
      await disposalOrder.reduce<Promise<void>>(async (chain, sym) => {
        await chain;
        const binding = this.#bindings.get(sym);
        if (binding?.dispose === undefined || !this.#singletons.has(sym)) {
          return;
        }
        const instance = this.#singletons.get(sym);
        this.#singletons.delete(sym);
        if (instance === undefined) {
          return;
        }
        await this.#runSingleDisposer(binding.token.name, binding.dispose, instance, failures);
      }, Promise.resolve());
    } finally {
      this.#singletons.clear();
    }

    if (failures.length > 0 && this.#onDisposeError === undefined) {
      const names = failures.map((entry) => entry.tokenName).join(", ");
      throw new AggregateError(
        failures.map((entry) => entry.error),
        `DI container disposal failed for: ${names}.`,
      );
    }
  }

  async #runSingleDisposer(
    tokenName: string,
    disposeFn: (instance: unknown) => Promise<void> | void,
    instance: unknown,
    failures: Array<{ readonly tokenName: string; readonly error: unknown }>,
  ): Promise<void> {
    try {
      if (this.#disposalTimeoutMs === undefined) {
        await disposeFn(instance);
      } else {
        await this.#withDisposalTimeout(tokenName, disposeFn(instance), this.#disposalTimeoutMs);
      }
    } catch (error: unknown) {
      failures.push({ tokenName, error });
      this.#onDisposeError?.(tokenName, error);
    }
  }

  async #withDisposalTimeout(
    tokenName: string,
    pending: Promise<void> | void,
    timeoutMs: number,
  ): Promise<void> {
    let disposeFailure: { readonly caught: true; readonly error: unknown } | undefined;
    const tracked = (async (): Promise<void> => {
      try {
        await pending;
      } catch (error: unknown) {
        disposeFailure = { caught: true, error };
      }
    })();

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        tracked,
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`Disposer for "${tokenName}" timed out after ${timeoutMs}ms.`));
          }, timeoutMs);
        }),
      ]);
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }

    if (disposeFailure !== undefined) {
      throw disposeFailure.error instanceof Error
        ? disposeFailure.error
        : new Error(String(disposeFailure.error));
    }
  }

  #computeOwnTopologicalOrder(): symbol[] {
    const visited = new Set<symbol>();
    const active = new Set<symbol>();
    const ordered: symbol[] = [];

    const visit = (tokenId: symbol): void => {
      if (visited.has(tokenId) || active.has(tokenId)) {
        return;
      }
      const binding = this.#bindings.get(tokenId);
      if (binding === undefined) {
        return;
      }
      active.add(tokenId);
      for (const depToken of binding.dependencies) {
        if (this.#bindings.has(depToken.id)) {
          visit(depToken.id);
        }
      }
      active.delete(tokenId);
      visited.add(tokenId);
      ordered.push(tokenId);
    };

    for (const tokenId of this.#bindings.keys()) {
      visit(tokenId);
    }
    this.#topologicalSymbols = ordered;
    return ordered;
  }

  #collectEffectiveBindings(): Map<
    symbol,
    {
      readonly token: InjectionToken;
      readonly lifecycle: DiLifecycle;
      readonly dependencies: readonly InjectionToken[];
      readonly dependencyIds: ReadonlySet<symbol>;
      readonly factory: (resolve: <TDep>(token: InjectionToken<TDep>) => TDep) => unknown;
      readonly dispose?: ((instance: unknown) => Promise<void> | void) | undefined;
    }
  > {
    const combined =
      this.#parent === undefined
        ? new Map<
            symbol,
            {
              readonly token: InjectionToken;
              readonly lifecycle: DiLifecycle;
              readonly dependencies: readonly InjectionToken[];
              readonly dependencyIds: ReadonlySet<symbol>;
              readonly factory: (resolve: <TDep>(token: InjectionToken<TDep>) => TDep) => unknown;
              readonly dispose?: ((instance: unknown) => Promise<void> | void) | undefined;
            }
          >()
        : this.#parent.#collectEffectiveBindings();
    for (const [id, binding] of this.#bindings.entries()) {
      combined.set(id, binding);
    }
    return combined;
  }

  #evictOnRejection(cache: Map<symbol, unknown>, tokenId: symbol, candidate: unknown): void {
    if (!DiContainer.#isPromiseLike(candidate)) {
      return;
    }
    void (async (): Promise<void> => {
      try {
        await candidate;
      } catch {
        if (cache.get(tokenId) === candidate) {
          cache.delete(tokenId);
        }
      }
    })();
  }

  static #isFactory<TValue>(
    candidate: TValue | ((resolve: <TDep>(depToken: InjectionToken<TDep>) => TDep) => TValue),
  ): candidate is (resolve: <TDep>(depToken: InjectionToken<TDep>) => TDep) => TValue {
    return typeof candidate === "function";
  }

  static #isPromiseLike(value: unknown): value is PromiseLike<unknown> {
    return (
      (typeof value === "object" || typeof value === "function") &&
      value !== null &&
      "then" in value &&
      typeof value.then === "function"
    );
  }

  static #assertBoundValue<TValue>(
    _token: InjectionToken<TValue>,
    _value: unknown,
  ): asserts _value is TValue {
    // Type witness backed by the unique symbol identity of InjectionToken<TValue>.
  }
}
