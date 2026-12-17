export interface ProviderPricing {
  readonly inputPerMillionUsd: number;
  readonly cachedInputPerMillionUsd: number;
  readonly reasoningPerMillionUsd: number;
  readonly audioPerMillionUsd: number;
  readonly outputPerMillionUsd: number;
  readonly batchDiscountFactor?: number;
}
