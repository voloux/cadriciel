import type { ColorInput } from "./color_input.js";

export interface ColorAxisConfig {
  readonly scheme?: "system" | "light" | "dark" | undefined;
  readonly contrast?: "standard" | "high" | "apca-strict" | undefined;
  readonly darkModel?: "tonal-lift" | "hairline" | "shadow" | "glass-luminance" | undefined;
  readonly semantic?:
    | {
        readonly secondary?: ColorInput | undefined;
        readonly accent?: ColorInput | undefined;
        readonly success?: ColorInput | undefined;
        readonly warning?: ColorInput | undefined;
        readonly danger?: ColorInput | undefined;
        readonly info?: ColorInput | undefined;
      }
    | undefined;
  readonly canvas?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly brand?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly surface?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly surfaceRecessed?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly foreground?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly foregroundMuted?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly border?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly borderStrong?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly focusRing?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly scrim?:
    | { readonly light?: ColorInput | undefined; readonly dark?: ColorInput | undefined }
    | undefined;
  readonly preserveBrandSeed?: boolean | undefined;
  readonly chromaScale?: number | undefined;
  readonly wideGamut?: boolean | undefined;
  readonly respectSystemContrast?: boolean | undefined;
  readonly hueTintedNeutrals?: boolean | undefined;
}
