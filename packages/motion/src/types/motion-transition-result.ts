export interface MotionTransitionResult {
  readonly reduced: boolean;
  readonly springDurationMs: number;
  readonly springEase: string;
  readonly enterDurationMs: number;
  readonly exitDurationMs: number;
  readonly fastDurationMs: number;
  readonly baseDurationMs: number;
  readonly enterEase: string;
  readonly exitEase: string;
  readonly standardEase: string;
  readonly springTransition: (...props: readonly string[]) => string | undefined;
  readonly colorTransition: (...props: readonly string[]) => string | undefined;
}
