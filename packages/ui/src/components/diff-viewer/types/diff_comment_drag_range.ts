export interface DiffCommentDragRange {
  readonly side: "old" | "new";
  readonly anchorLine: number;
  readonly currentLine: number;
  readonly dragged: boolean;
}
