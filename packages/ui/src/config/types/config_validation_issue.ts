export interface ConfigValidationIssue {
  /** JSON Pointer to the offending value (for example `/surface/border/style`). */
  readonly path: string;
  readonly message: string;
  /**
   * Machine-readable category. `out-of-range` and `inconsistent` values have the right type and
   * still resolve; every other code marks a value that cannot be used at all.
   */
  readonly code:
    | "unknown-property"
    | "missing-required"
    | "invalid-type"
    | "invalid-value"
    | "out-of-range"
    | "inconsistent";
}
