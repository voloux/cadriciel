export interface ComponentDefaultsConfig {
  readonly button?:
    | { readonly emphasis?: "solid" | "soft" | "outline" | "ghost" | "glass" | undefined }
    | undefined;
  readonly input?:
    | { readonly emphasis?: "solid" | "soft" | "outline" | "ghost" | "glass" | undefined }
    | undefined;
  readonly sheet?: { readonly backdropBlur?: boolean | undefined } | undefined;
  readonly toast?:
    | {
        readonly position?:
          | "top-start"
          | "top-center"
          | "top-end"
          | "bottom-start"
          | "bottom-center"
          | "bottom-end"
          | undefined;
      }
    | undefined;
  readonly date?: { readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined } | undefined;
}
