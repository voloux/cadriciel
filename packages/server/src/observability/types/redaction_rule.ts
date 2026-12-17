export interface RedactionRule {
  readonly pattern: RegExp;
  readonly replacement: string;
}
