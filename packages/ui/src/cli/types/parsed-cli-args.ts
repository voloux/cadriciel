export interface ParsedCliArgs {
  /** Arguments that are neither a flag nor a flag's value, in order. */
  readonly positionals: readonly string[];
  /** `--flag value` and `--flag=value` pairs. A value flag given without a value is absent. */
  readonly values: ReadonlyMap<string, string>;
  /** Boolean flags that were present, such as `--tailwind`. */
  readonly switches: ReadonlySet<string>;
}
