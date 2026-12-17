export interface LayoutAxisConfig {
  readonly breakpoints?:
    | {
        readonly sm?: number | undefined;
        readonly md?: number | undefined;
        readonly lg?: number | undefined;
        readonly xl?: number | undefined;
        readonly xxl?: number | undefined;
      }
    | undefined;
  readonly direction?: "ltr" | "rtl" | "auto" | undefined;
  readonly safeArea?: "auto" | "none" | undefined;
  readonly zIndex?:
    | {
        readonly sticky?: number | undefined;
        readonly dropdown?: number | undefined;
        readonly overlay?: number | undefined;
        readonly modal?: number | undefined;
        readonly popover?: number | undefined;
        readonly toast?: number | undefined;
        readonly tooltip?: number | undefined;
      }
    | undefined;
  readonly scrollbar?: "native" | "overlay-thin" | "hidden" | undefined;
  readonly adaptivePresentation?: "auto" | "web-style" | "native-style" | undefined;
  readonly cssLayer?: string | undefined;
  readonly topLayer?: boolean | undefined;
  readonly anchorPositioning?: "hybrid" | "js-only" | undefined;
  readonly containerQueries?: boolean | undefined;
}
