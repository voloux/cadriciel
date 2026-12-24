export interface ComponentDefaultsConfig {
  readonly button?:
    | {
        readonly emphasis?: "solid" | "soft" | "outline" | "ghost" | "glass" | undefined;
        readonly shape?: "rounded" | "pill" | "sharp" | undefined;
        readonly fontWeight?: "regular" | "medium" | "semibold" | "bold" | undefined;
        readonly textTransform?: "none" | "uppercase" | undefined;
      }
    | undefined;
  readonly input?:
    | {
        readonly emphasis?: "solid" | "soft" | "outline" | "ghost" | "glass" | undefined;
        readonly shape?: "rounded" | "pill" | "sharp" | undefined;
        readonly borderless?: boolean | undefined;
        readonly fill?: "recessed" | "surface" | undefined;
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
  readonly chip?: { readonly shape?: "pill" | "rounded" | "sharp" | undefined } | undefined;
  readonly link?:
    | {
        readonly tone?:
          | "neutral"
          | "brand"
          | "secondary"
          | "accent"
          | "success"
          | "warning"
          | "danger"
          | "info"
          | undefined;
        readonly underline?: "always" | "hover" | "none" | undefined;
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
        readonly stacked?: boolean | undefined;
        readonly hotkey?: string | undefined;
      }
    | undefined;
  readonly switch?: { readonly shape?: "pill" | "rounded" | "sharp" | undefined } | undefined;
  readonly date?:
    | {
        readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
        readonly segmented?: boolean | undefined;
        readonly calendar?: string | undefined;
        readonly timeZone?: string | undefined;
      }
    | undefined;
  readonly tooltip?:
    | { readonly warmupDelayMs?: number | undefined; readonly cooldownMs?: number | undefined }
    | undefined;
  readonly select?: { readonly nativeProgressive?: boolean | undefined } | undefined;
  readonly formField?:
    | { readonly validationMode?: "onBlur" | "onChange" | "onSubmit" | "eager" | undefined }
    | undefined;
  readonly tokens?:
    | {
        readonly buttonBg?: string | undefined;
        readonly buttonRadius?: string | undefined;
        readonly cardBg?: string | undefined;
        readonly cardRadius?: string | undefined;
        readonly inputBg?: string | undefined;
        readonly inputRadius?: string | undefined;
        readonly modalRadius?: string | undefined;
        readonly popoverRadius?: string | undefined;
        readonly toastRadius?: string | undefined;
      }
    | undefined;
}
