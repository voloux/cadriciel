export interface FuzzyMatchResult<T> {
  readonly item: T;
  readonly score: number;
  readonly spans: ReadonlyArray<readonly [number, number]>;
}
