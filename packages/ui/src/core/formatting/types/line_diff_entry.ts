export interface LineDiffEntry {
  readonly type: "equal" | "added" | "removed";
  readonly content: string;
  readonly oldLineNumber: number | null;
  readonly newLineNumber: number | null;
}
