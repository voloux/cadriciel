export interface SpringConfig {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
  readonly restDelta?: number | undefined;
  readonly restSpeed?: number | undefined;
}
