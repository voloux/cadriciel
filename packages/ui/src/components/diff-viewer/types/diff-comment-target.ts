export interface DiffCommentTarget {
  readonly side: "old" | "new";
  readonly lineNumber: number;
  readonly content: string;
}
