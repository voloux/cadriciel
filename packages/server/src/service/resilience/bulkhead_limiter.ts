export class BulkheadLimiter {
  readonly #maxConcurrentGlobal: number;
  readonly #maxConcurrentPerTenant: number;
  readonly #maxQueueSize: number;
  readonly #queueTimeoutMs: number | undefined;
  #activeGlobal = 0;
  #activeUntenanted = 0;
  #rejectedCount = 0;
  readonly #activeByTenant = new Map<string, number>();
  readonly #waitQueue: Array<{
    readonly tenantId: string | null;
    readonly grant: (handle: { readonly release: () => void }) => void;
    readonly cancel: () => void;
  }> = [];

  constructor(
    options: {
      readonly maxConcurrentGlobal?: number;
      readonly maxConcurrentPerTenant?: number;
      readonly maxQueueSize?: number;
      readonly queueTimeoutMs?: number;
    } = {},
  ) {
    const rawGlobal = options.maxConcurrentGlobal ?? 200;
    if (!Number.isFinite(rawGlobal) || rawGlobal < 1) {
      throw new RangeError("maxConcurrentGlobal must be a finite number >= 1.");
    }
    const rawPerTenant = options.maxConcurrentPerTenant ?? 50;
    if (!Number.isFinite(rawPerTenant) || rawPerTenant < 1) {
      throw new RangeError("maxConcurrentPerTenant must be a finite number >= 1.");
    }
    const rawQueueSize = options.maxQueueSize ?? 0;
    if (!Number.isFinite(rawQueueSize) || rawQueueSize < 0) {
      throw new RangeError("maxQueueSize must be a finite non-negative number.");
    }
    if (
      options.queueTimeoutMs !== undefined &&
      (!Number.isFinite(options.queueTimeoutMs) || options.queueTimeoutMs <= 0)
    ) {
      throw new RangeError("queueTimeoutMs must be a finite positive number.");
    }
    this.#maxConcurrentGlobal = Math.floor(rawGlobal);
    this.#maxConcurrentPerTenant = Math.floor(rawPerTenant);
    this.#maxQueueSize = Math.floor(rawQueueSize);
    this.#queueTimeoutMs = options.queueTimeoutMs;
  }

  tryAcquire(tenantId?: string | null): boolean {
    const normalized = BulkheadLimiter.#normalizeTenantId(tenantId);
    if (!this.#tryAcquireNormalized(normalized)) {
      this.#rejectedCount += 1;
      return false;
    }
    return true;
  }

  async acquire(
    options: {
      readonly tenantId?: string | null;
      readonly signal?: AbortSignal;
      readonly timeoutMs?: number;
    } = {},
  ): Promise<{ readonly release: () => void } | null> {
    if (options.signal?.aborted === true) {
      this.#rejectedCount += 1;
      return null;
    }

    const normalized = BulkheadLimiter.#normalizeTenantId(options.tenantId);
    if (this.#tryAcquireNormalized(normalized)) {
      return this.#createHandle(normalized);
    }

    if (this.#maxQueueSize === 0 || this.#waitQueue.length >= this.#maxQueueSize) {
      this.#rejectedCount += 1;
      return null;
    }

    const effectiveTimeoutMs =
      options.timeoutMs !== undefined && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
        ? options.timeoutMs
        : this.#queueTimeoutMs;

    return new Promise<{ readonly release: () => void } | null>((resolve) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const refs: {
        onAbort: (() => void) | undefined;
        entry:
          | {
              readonly tenantId: string | null;
              readonly grant: (handle: { readonly release: () => void }) => void;
              readonly cancel: () => void;
            }
          | undefined;
      } = { onAbort: undefined, entry: undefined };

      const cleanup = (): void => {
        if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
        }
        if (options.signal !== undefined && refs.onAbort !== undefined) {
          options.signal.removeEventListener("abort", refs.onAbort);
        }
      };

      const removeFromQueue = (): void => {
        if (refs.entry === undefined) {
          return;
        }
        const idx = this.#waitQueue.indexOf(refs.entry);
        if (idx !== -1) {
          this.#waitQueue.splice(idx, 1);
        }
      };

      const failWaiter = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        removeFromQueue();
        cleanup();
        this.#rejectedCount += 1;
        resolve(null);
      };

      refs.onAbort = (): void => {
        failWaiter();
      };

      refs.entry = {
        tenantId: normalized,
        grant: (handle: { readonly release: () => void }): void => {
          if (settled) {
            handle.release();
            return;
          }
          settled = true;
          cleanup();
          resolve(handle);
        },
        cancel: failWaiter,
      };

      this.#waitQueue.push(refs.entry);

      if (options.signal !== undefined) {
        options.signal.addEventListener("abort", refs.onAbort, { once: true });
      }
      if (effectiveTimeoutMs !== undefined) {
        timer = setTimeout(failWaiter, effectiveTimeoutMs);
      }
    });
  }

  release(tenantId?: string | null): void {
    const normalized = BulkheadLimiter.#normalizeTenantId(tenantId);
    if (normalized !== null) {
      const tenantActive = this.#activeByTenant.get(normalized) ?? 0;
      if (tenantActive <= 0) {
        return;
      }
      if (tenantActive === 1) {
        this.#activeByTenant.delete(normalized);
      } else {
        this.#activeByTenant.set(normalized, tenantActive - 1);
      }
      this.#activeGlobal -= 1;
    } else {
      if (this.#activeUntenanted <= 0) {
        return;
      }
      this.#activeUntenanted -= 1;
      this.#activeGlobal -= 1;
    }
    this.#drainQueue();
  }

  get activeCount(): number {
    return this.#activeGlobal;
  }

  getMetrics(): {
    readonly activeGlobal: number;
    readonly maxConcurrentGlobal: number;
    readonly maxConcurrentPerTenant: number;
    readonly activeTenants: number;
    readonly queuedCount: number;
    readonly maxQueueSize: number;
    readonly rejectedCount: number;
  } {
    return Object.freeze({
      activeGlobal: this.#activeGlobal,
      maxConcurrentGlobal: this.#maxConcurrentGlobal,
      maxConcurrentPerTenant: this.#maxConcurrentPerTenant,
      activeTenants: this.#activeByTenant.size,
      queuedCount: this.#waitQueue.length,
      maxQueueSize: this.#maxQueueSize,
      rejectedCount: this.#rejectedCount,
    });
  }

  #tryAcquireNormalized(normalized: string | null): boolean {
    if (this.#activeGlobal >= this.#maxConcurrentGlobal) {
      return false;
    }
    if (normalized !== null) {
      const tenantActive = this.#activeByTenant.get(normalized) ?? 0;
      if (tenantActive >= this.#maxConcurrentPerTenant) {
        return false;
      }
      this.#activeByTenant.set(normalized, tenantActive + 1);
    } else {
      this.#activeUntenanted += 1;
    }
    this.#activeGlobal += 1;
    return true;
  }

  #createHandle(normalized: string | null): { readonly release: () => void } {
    let released = false;
    return {
      release: (): void => {
        if (released) {
          return;
        }
        released = true;
        this.release(normalized);
      },
    };
  }

  #drainQueue(): void {
    let index = 0;
    while (index < this.#waitQueue.length && this.#activeGlobal < this.#maxConcurrentGlobal) {
      const candidate = this.#waitQueue[index];
      if (candidate === undefined) {
        break;
      }
      if (this.#tryAcquireNormalized(candidate.tenantId)) {
        this.#waitQueue.splice(index, 1);
        candidate.grant(this.#createHandle(candidate.tenantId));
      } else {
        index += 1;
      }
    }
  }

  static #normalizeTenantId(tenantId: string | null | undefined): string | null {
    if (tenantId === undefined || tenantId === null) {
      return null;
    }
    const trimmed = tenantId.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
}
