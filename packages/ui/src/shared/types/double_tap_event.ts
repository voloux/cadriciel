export interface DoubleTapEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => { readonly left: number; readonly width: number } }
    | undefined;
}
