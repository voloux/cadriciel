export type DiffDisplayRow =
  | {
      readonly kind: "line";
      readonly key: string;
      readonly type: "equal" | "added" | "removed";
      readonly content: string;
      readonly oldLineNumber: number | null;
      readonly newLineNumber: number | null;
    }
  | {
      readonly kind: "folded";
      readonly key: string;
      readonly foldId: string;
      readonly hiddenCount: number;
    };
