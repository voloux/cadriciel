export interface SpringValueResult {
  readonly value: number;
  readonly velocity: number;
  readonly settled: boolean;
  readonly setTarget: (nextTarget: number) => void;
  readonly jump: (nextValue: number) => void;
}
