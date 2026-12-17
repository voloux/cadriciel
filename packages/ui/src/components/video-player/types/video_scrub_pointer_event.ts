export interface VideoScrubPointerEvent {
  readonly clientX: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => { readonly left: number; readonly width: number };
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}
