export interface DataResidencyPolicy {
  readonly allowedRegions: readonly string[];
  readonly zdrProvidersOnly: boolean;
  readonly cmekKeyId?: string;
}
