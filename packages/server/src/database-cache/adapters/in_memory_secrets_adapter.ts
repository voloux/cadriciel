import { SystemClock } from "../../domain/index.js";
import { domainConflict, err, ok, transientFault } from "../../result-pipeline/index.js";

import type { ClockPort } from "../../domain/index.js";
import type { SecretStorePort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemorySecretsAdapter implements SecretStorePort {
  readonly name = "in-memory-secrets";
  readonly #clock: ClockPort;
  readonly #secrets = new Map<string, { value: string; expiresAtMs: number }>();
  readonly #listeners = new Map<string, Set<(newValue: string) => void>>();

  constructor(
    initial: Readonly<Record<string, string>> = {},
    clock: ClockPort = new SystemClock(),
  ) {
    this.#clock = clock;
    const expiresAtMs = this.#clock.nowMs() + 3_600_000;
    for (const [path, value] of Object.entries(initial)) {
      this.#secrets.set(path, { value, expiresAtMs });
    }
  }

  setSecret(path: string, value: string, ttlMs = 3_600_000): void {
    const existed = this.#secrets.has(path);
    const effectiveTtl = Number.isFinite(ttlMs) ? ttlMs : 3_600_000;
    this.#secrets.set(path, { value, expiresAtMs: this.#clock.nowMs() + effectiveTtl });
    if (existed) {
      const listeners = this.#listeners.get(path);
      if (listeners !== undefined) {
        const snapshot = [...listeners];
        for (const listener of snapshot) {
          try {
            listener(value);
          } catch {
            // Isolate rotation listener errors so subsequent listeners still receive updates.
          }
        }
      }
    }
  }

  async ping(signal?: AbortSignal): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (signal?.aborted === true) {
      return err(transientFault("SECRETS_ABORTED", "Secrets ping aborted."));
    }
    return ok(undefined);
  }

  async getSecret(path: string): Promise<Result<string, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#secrets.get(path);
    if (entry === undefined) {
      return err(domainConflict("SECRET_NOT_FOUND", `Secret "${path}" not found.`));
    }
    if (this.#clock.nowMs() >= entry.expiresAtMs) {
      this.#secrets.delete(path);
      return err(domainConflict("SECRET_EXPIRED", `Secret "${path}" has expired.`));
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
    if (this.#clock.nowMs() >= entry.expiresAtMs) {
      this.#secrets.delete(path);
      return err(domainConflict("SECRET_EXPIRED", `Secret lease "${path}" has expired.`));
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
    this.#secrets.clear();
    this.#listeners.clear();
  }
}
