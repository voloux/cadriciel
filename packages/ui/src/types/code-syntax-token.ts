export interface CodeSyntaxToken {
  readonly kind: "plain" | "keyword" | "string" | "comment" | "number" | "type" | "punctuation";
  readonly value: string;
}
