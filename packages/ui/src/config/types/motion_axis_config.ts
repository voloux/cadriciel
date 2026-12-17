export interface MotionAxisConfig {
  readonly profile?: "snappy" | "fluid" | "playful" | "calm" | "instant" | undefined;
  readonly durationScale?: number | undefined;
  readonly springs?:
    | {
        readonly micro?:
          | { readonly stiffness: number; readonly damping: number; readonly mass: number }
          | undefined;
        readonly standard?:
          | { readonly stiffness: number; readonly damping: number; readonly mass: number }
          | undefined;
        readonly expressive?:
          | { readonly stiffness: number; readonly damping: number; readonly mass: number }
          | undefined;
      }
    | undefined;
  readonly easing?:
    | {
        readonly enter?: readonly [number, number, number, number] | undefined;
        readonly exit?: readonly [number, number, number, number] | undefined;
        readonly standard?: readonly [number, number, number, number] | undefined;
      }
    | undefined;
  readonly reducedMotion?: "system" | "fade" | "instant" | undefined;
  readonly layoutTransitions?: boolean | undefined;
  readonly atomicThemeSwitch?: boolean | undefined;
  readonly pauseOffscreenAnimations?: boolean | undefined;
}
