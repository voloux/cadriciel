export interface ComponentDefaultsConfig {
  readonly button?:
    | {
        readonly emphasis?: "solid" | "soft" | "outline" | "ghost" | "glass" | undefined;
        readonly shape?: "rounded" | "pill" | "sharp" | undefined;
        readonly fontWeight?: "medium" | "semibold" | "bold" | undefined;
        readonly textTransform?: "none" | "uppercase" | undefined;
      }
    | undefined;
  readonly input?:
    | {
        readonly emphasis?: "solid" | "soft" | "outline" | "ghost" | "glass" | undefined;
        readonly shape?: "rounded" | "pill" | "sharp" | undefined;
        readonly borderless?: boolean | undefined;
      }
    | undefined;
  readonly card?:
    | {
        readonly emphasis?: "soft" | "outline" | "glass" | undefined;
        readonly tier?: "base" | "raised" | "recessed" | undefined;
        readonly radius?: "none" | "xs" | "sm" | "md" | "lg" | "xl" | undefined;
      }
    | undefined;
  readonly badge?:
    | {
        readonly emphasis?: "solid" | "soft" | "outline" | undefined;
        readonly shape?: "pill" | "rounded" | "sharp" | undefined;
        readonly textTransform?: "none" | "uppercase" | undefined;
      }
    | undefined;
  readonly tabs?:
    | { readonly variant?: "underline" | "pill" | "segmented" | "glass" | undefined }
    | undefined;
  readonly avatar?: { readonly shape?: "circle" | "rounded" | "square" | undefined } | undefined;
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
  readonly switch?: { readonly shape?: "pill" | "rounded" | "sharp" | undefined } | undefined;
  readonly date?: { readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined } | undefined;
}
