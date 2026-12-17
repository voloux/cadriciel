export interface ScrubDragOptions {
  readonly axis?: "horizontal" | "vertical" | undefined;
  readonly value: number;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly pixelsPerStep?: number | undefined;
  readonly enabled?: boolean | undefined;
  readonly onValueChange: (nextValue: number) => void;
}
