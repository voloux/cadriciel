export interface SwipeCommitResult {
  readonly committed: boolean;
  readonly direction: "positive" | "negative" | "none";
}
