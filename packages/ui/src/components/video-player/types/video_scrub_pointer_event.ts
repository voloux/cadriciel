export interface VideoScrubPointerEvent {
  readonly clientX: number;
  /** How often the mouse has clicked. A click of the keyboard or of a screen reader counts 0. */
  readonly detail?: number | undefined;
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => { readonly left: number; readonly width: number };
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}
