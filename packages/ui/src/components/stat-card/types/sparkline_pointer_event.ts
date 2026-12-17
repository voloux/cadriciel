export interface SparklinePointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly currentTarget?: unknown;
  readonly stopPropagation?: (() => void) | undefined;
}
