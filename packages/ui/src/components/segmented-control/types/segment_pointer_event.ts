export interface SegmentPointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX?: number | undefined;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => { readonly left: number; readonly width: number } }
    | undefined;
}
