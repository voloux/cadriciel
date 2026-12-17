import type { SpinnerVariant } from "./spinner_variant.js";

export interface SpinnerOptions {
  readonly variant: SpinnerVariant;
  readonly size: "sm" | "md" | "lg" | number;
}
