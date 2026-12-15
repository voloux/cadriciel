export interface LineDiffResult {
  readonly lines: ReadonlyArray<
    | {
        readonly type: "equal" | "added" | "removed";
        readonly content: string;
        readonly oldLineNumber: number | null;
        readonly newLineNumber: number | null;
      }
    | { readonly type: "folded"; readonly hiddenCount: number }
  >;
  readonly additions: number;
  readonly deletions: number;
}
