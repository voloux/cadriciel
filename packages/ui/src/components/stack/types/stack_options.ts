export interface StackOptions {
  readonly dir?: "ltr" | "rtl" | "auto" | undefined;
  readonly configDirection: "ltr" | "rtl" | "auto";
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: string;
  readonly durationScale: number;
}
