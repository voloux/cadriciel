export interface LayeredConfigLoadOptions {
  readonly envPrefix?: string | undefined;
  readonly envSeparator?: string | undefined;
  readonly envKeyNormalizer?: ((segment: string) => string) | undefined;
  readonly allowlistedKeys?: readonly string[] | undefined;
}
