export interface SplitPaneMeasurableNode {
  readonly getBoundingClientRect: () => { readonly width: number; readonly height: number };
}
