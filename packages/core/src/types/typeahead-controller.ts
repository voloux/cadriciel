export interface TypeaheadController {
  readonly pushChar: (char: string, timestampMs: number) => number;
  readonly getBuffer: () => string;
  readonly reset: () => void;
}
