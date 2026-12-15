export interface ResolvedMotionTiming {
  readonly durationMs: number;
  readonly mode: "spring" | "fade" | "instant";
  readonly cssTimingFunction: string;
}
