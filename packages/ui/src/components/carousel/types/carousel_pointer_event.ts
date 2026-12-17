export interface CarouselPointerEvent {
  readonly clientX: number;
  readonly clientY?: number | undefined;
  readonly button: number;
  readonly buttons?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}
