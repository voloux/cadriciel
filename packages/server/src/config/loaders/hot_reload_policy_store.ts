import { err, ok, validationFault } from "../../result-pipeline/index.js";

import type { FieldValidationIssue, PlatformFault, Result } from "../../result-pipeline/index.js";
import type { HotReloadPolicies } from "../types/hot_reload_policies.js";
import type { HotReloadPolicyPatch } from "../types/hot_reload_policy_patch.js";

export class HotReloadPolicyStore {
  static readonly #FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  #current: HotReloadPolicies;
  #version = 0;
  readonly #history: HotReloadPolicies[] = [];
  readonly #listeners = new Set<(policies: HotReloadPolicies) => void>();
  readonly #onListenerError: ((error: unknown) => void) | undefined;

  constructor(
    initial?: Partial<HotReloadPolicies>,
    options?: { readonly onListenerError?: ((error: unknown) => void) | undefined },
  ) {
    this.#onListenerError = options?.onListenerError;
    const candidate = HotReloadPolicyStore.#buildPolicies(
      {
        rateLimitMultiplier: 1,
        circuitBreakerThreshold: 5,
        defaultCacheTtlMs: 60_000,
        logSampleRate: 0.1,
        featureFlags: Object.freeze({}),
      },
      initial ?? {},
    );
    const issues = HotReloadPolicyStore.#validatePolicies(candidate);
    if (issues.length > 0) {
      throw new RangeError(issues.map((issue) => issue.message).join(" "));
    }
    this.#current = candidate;
  }

  get version(): number {
    return this.#version;
  }

  getSnapshot(): HotReloadPolicies {
    return this.#current;
  }

  applyAtomicUpdate(patch: HotReloadPolicyPatch): HotReloadPolicies {
    const candidate = HotReloadPolicyStore.#buildPolicies(this.#current, patch);
    const issues = HotReloadPolicyStore.#validatePolicies(candidate);
    if (issues.length > 0) {
      throw new RangeError(issues.map((issue) => issue.message).join(" "));
    }
    this.#commit(candidate);
    return this.#current;
  }

  tryApplyAtomicUpdate(patch: HotReloadPolicyPatch): Result<HotReloadPolicies, PlatformFault> {
    const candidate = HotReloadPolicyStore.#buildPolicies(this.#current, patch);
    const issues = HotReloadPolicyStore.#validatePolicies(candidate);
    if (issues.length > 0) {
      return err(validationFault(issues, "Hot-reload policy update failed validation."));
    }
    this.#commit(candidate);
    return ok(this.#current);
  }

  rollback(): boolean {
    const previous = this.#history.pop();
    if (previous === undefined) {
      return false;
    }
    this.#current = previous;
    this.#version += 1;
    this.#notifyListeners(this.#current);
    return true;
  }

  subscribe(listener: (policies: HotReloadPolicies) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #commit(nextPolicies: HotReloadPolicies): void {
    this.#history.push(this.#current);
    this.#current = nextPolicies;
    this.#version += 1;
    this.#notifyListeners(this.#current);
  }

  #notifyListeners(snapshot: HotReloadPolicies): void {
    const listenersSnapshot = [...this.#listeners];
    for (const listener of listenersSnapshot) {
      try {
        listener(snapshot);
      } catch (error: unknown) {
        this.#onListenerError?.(error);
      }
    }
  }

  static #buildPolicies(base: HotReloadPolicies, patch: HotReloadPolicyPatch): HotReloadPolicies {
    const flagMap = new Map<string, boolean>();
    for (const [key, val] of Object.entries(base.featureFlags)) {
      if (!HotReloadPolicyStore.#FORBIDDEN_KEYS.has(key)) {
        flagMap.set(key, val);
      }
    }
    if (patch.featureFlags !== undefined) {
      for (const [key, val] of Object.entries(patch.featureFlags)) {
        if (HotReloadPolicyStore.#FORBIDDEN_KEYS.has(key)) {
          continue;
        }
        if (val === undefined || val === null) {
          flagMap.delete(key);
        } else {
          flagMap.set(key, val);
        }
      }
    }
    const nextFlags: Record<string, boolean> = {};
    for (const [key, val] of flagMap.entries()) {
      nextFlags[key] = val;
    }
    return Object.freeze({
      rateLimitMultiplier: patch.rateLimitMultiplier ?? base.rateLimitMultiplier,
      circuitBreakerThreshold: patch.circuitBreakerThreshold ?? base.circuitBreakerThreshold,
      defaultCacheTtlMs: patch.defaultCacheTtlMs ?? base.defaultCacheTtlMs,
      logSampleRate: patch.logSampleRate ?? base.logSampleRate,
      featureFlags: Object.freeze(nextFlags),
    });
  }

  static #validatePolicies(policies: HotReloadPolicies): FieldValidationIssue[] {
    const issues: FieldValidationIssue[] = [];
    if (
      typeof policies.rateLimitMultiplier !== "number" ||
      !Number.isFinite(policies.rateLimitMultiplier) ||
      policies.rateLimitMultiplier <= 0
    ) {
      issues.push({
        path: "rateLimitMultiplier",
        code: "INVALID_POLICY_BOUND",
        message: "rateLimitMultiplier must be a finite number greater than 0.",
      });
    }
    if (
      typeof policies.circuitBreakerThreshold !== "number" ||
      !Number.isFinite(policies.circuitBreakerThreshold) ||
      policies.circuitBreakerThreshold < 1
    ) {
      issues.push({
        path: "circuitBreakerThreshold",
        code: "INVALID_POLICY_BOUND",
        message: "circuitBreakerThreshold must be a finite number greater than or equal to 1.",
      });
    }
    if (
      typeof policies.defaultCacheTtlMs !== "number" ||
      !Number.isFinite(policies.defaultCacheTtlMs) ||
      policies.defaultCacheTtlMs < 0
    ) {
      issues.push({
        path: "defaultCacheTtlMs",
        code: "INVALID_POLICY_BOUND",
        message: "defaultCacheTtlMs must be a finite number greater than or equal to 0.",
      });
    }
    if (
      typeof policies.logSampleRate !== "number" ||
      !Number.isFinite(policies.logSampleRate) ||
      policies.logSampleRate < 0 ||
      policies.logSampleRate > 1
    ) {
      issues.push({
        path: "logSampleRate",
        code: "INVALID_POLICY_BOUND",
        message: "logSampleRate must be a finite number between 0 and 1 inclusive.",
      });
    }
    return issues;
  }
}
