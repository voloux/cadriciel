export interface ProgressBarOptions {
  readonly value?: number | undefined;
  readonly bufferValue?: number | undefined;
  readonly segments?: number | undefined;
  readonly size: "sm" | "md" | "lg";
  readonly indeterminate: boolean;
}
