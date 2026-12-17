export interface SignatureCanvasPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly pressure?: number | undefined;
  readonly pointerType?: string | undefined;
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
}
