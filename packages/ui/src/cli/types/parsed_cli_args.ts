export interface ParsedCliArgs {
  /** Subcommand name, when present (for example `init`, `validate`, `compile`, or `audit-contrast`). */
  readonly command: string | undefined;
  /** Raw arguments following the subcommand name. */
  readonly rest: readonly string[];
  /** Arguments that are neither a flag nor a flag's value, in order. */
  readonly positionals: readonly string[];
  /** `--flag value` and `--flag=value` pairs. A value flag given without a value is absent. */
  readonly values: ReadonlyMap<string, string>;
  /** Boolean flags that were present, such as `--tailwind`. */
  readonly switches: ReadonlySet<string>;
}
