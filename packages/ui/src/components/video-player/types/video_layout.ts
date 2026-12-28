export interface VideoLayout {
  readonly size: "small" | "regular" | "wide";
  readonly hasSkipAndVolume: boolean;
  readonly hasDuration: boolean;
  readonly hasRate: boolean;
}
