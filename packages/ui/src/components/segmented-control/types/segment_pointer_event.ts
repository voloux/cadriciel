export interface SegmentPointerEvent {
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly clientX?: number | undefined;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => { readonly left: number; readonly width: number } }
    | undefined;
}
