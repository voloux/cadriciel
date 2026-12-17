import { domainConflict, err, ok } from "../../result-pipeline/index.js";

import type { SecretStorePort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemorySecretsAdapter implements SecretStorePort {
  readonly name = "in-memory-secrets";
  readonly #secrets = new Map<string, { value: string; expiresAtMs: number }>();
  readonly #listeners = new Map<string, Set<(newValue: string) => void>>();

  constructor(initial: Readonly<Record<string, string>> = {}) {
    for (const [path, value] of Object.entries(initial)) {
      this.#secrets.set(path, { value, expiresAtMs: Date.now() + 3_600_000 });
    }
  }

  setSecret(path: string, value: string, ttlMs = 3_600_000): void {
    const existed = this.#secrets.has(path);
    this.#secrets.set(path, { value, expiresAtMs: Date.now() + ttlMs });
    if (existed) {
      const listeners = this.#listeners.get(path);
      if (listeners !== undefined) {
        for (const listener of listeners) {
          listener(value);
        }
      }
    }
  }

  async ping(): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    return ok(undefined);
  }

  async getSecret(path: string): Promise<Result<string, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#secrets.get(path);
    if (entry === undefined) {
      return err(domainConflict("SECRET_NOT_FOUND", `Secret "${path}" not found.`));
    }
    return ok(entry.value);
  }

  async getLease(
    path: string,
  ): Promise<Result<{ readonly value: string; readonly expiresAtMs: number }, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#secrets.get(path);
    if (entry === undefined) {
      return err(domainConflict("SECRET_NOT_FOUND", `Secret lease "${path}" not found.`));
    }
    return ok({ value: entry.value, expiresAtMs: entry.expiresAtMs });
  }

  onRotation(path: string, listener: (newValue: string) => void): () => void {
    let set = this.#listeners.get(path);
    if (set === undefined) {
      set = new Set();
      this.#listeners.set(path, set);
    }
    set.add(listener);
    const targetSet = set;
    return () => {
      targetSet.delete(listener);
    };
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#listeners.clear();
  }
}
