export interface CodeLineItem {
  readonly key: string;
  readonly number: number;
  readonly text: string;
  readonly kind: "normal" | "highlight" | "added" | "removed";
}
