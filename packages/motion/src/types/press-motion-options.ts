export interface PressMotionOptions {
  readonly pressed: boolean;
  readonly hovered?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly pressScale?: number | undefined;
  readonly pressOpacity?: number | undefined;
  readonly hoverLift?: number | undefined;
  readonly reducedMotion?: boolean | undefined;
}
