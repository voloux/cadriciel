export class BulkheadLimiter {
  readonly #maxConcurrentGlobal: number;
  readonly #maxConcurrentPerTenant: number;
  #activeGlobal = 0;
  readonly #activeByTenant = new Map<string, number>();

  constructor(
    options: {
      readonly maxConcurrentGlobal?: number;
      readonly maxConcurrentPerTenant?: number;
    } = {},
  ) {
    this.#maxConcurrentGlobal = Math.max(1, options.maxConcurrentGlobal ?? 200);
    this.#maxConcurrentPerTenant = Math.max(1, options.maxConcurrentPerTenant ?? 50);
  }

  tryAcquire(tenantId?: string | null): boolean {
    if (this.#activeGlobal >= this.#maxConcurrentGlobal) {
      return false;
    }
    if (tenantId !== undefined && tenantId !== null) {
      const tenantActive = this.#activeByTenant.get(tenantId) ?? 0;
      if (tenantActive >= this.#maxConcurrentPerTenant) {
        return false;
      }
      this.#activeByTenant.set(tenantId, tenantActive + 1);
    }
    this.#activeGlobal += 1;
    return true;
  }

  release(tenantId?: string | null): void {
    this.#activeGlobal = Math.max(0, this.#activeGlobal - 1);
    if (tenantId !== undefined && tenantId !== null) {
      const tenantActive = this.#activeByTenant.get(tenantId) ?? 0;
      if (tenantActive <= 1) {
        this.#activeByTenant.delete(tenantId);
      } else {
        this.#activeByTenant.set(tenantId, tenantActive - 1);
      }
    }
  }

  get activeCount(): number {
    return this.#activeGlobal;
  }
}
