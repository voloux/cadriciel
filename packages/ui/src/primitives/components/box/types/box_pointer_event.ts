export interface BoxPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
  readonly buttons?: number | undefined;
  readonly shiftKey?: boolean | undefined;
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly timeStamp?: number | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => {
          readonly left: number;
          readonly top: number;
          readonly width: number;
          readonly height: number;
        };
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
