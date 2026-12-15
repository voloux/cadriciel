import type { PricingTierFeature } from "./pricing-tier-feature.js";

export interface PricingTier {
  readonly id: string;
  readonly name: string;
  readonly description?: string | undefined;
  readonly monthlyPrice: number;
  readonly annualPrice: number;
  readonly features: ReadonlyArray<string | PricingTierFeature>;
  readonly recommended?: boolean | undefined;
  readonly ctaLabel?: string | undefined;
  readonly badge?: string | undefined;
}
