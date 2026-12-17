export interface TreeViewPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
  readonly buttons?: number | undefined;
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}
