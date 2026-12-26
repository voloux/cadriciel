export interface ParsedStatValue {
  readonly isNumeric: boolean;
  readonly target: number;
  readonly prefix: string;
  readonly suffix: string;
  readonly decimals: number;
  readonly useGrouping: boolean;
  readonly hasDecimalComma?: boolean | undefined;
  readonly rawText: string;
}
