export interface MediaProgress {
  readonly currentTime: number;
  readonly duration: number;
  readonly isRemaining: boolean;
  readonly isRtl: boolean;
  /** Whether the whole duration follows. Defaults to `true`. */
  readonly hasDuration?: boolean | undefined;
}
