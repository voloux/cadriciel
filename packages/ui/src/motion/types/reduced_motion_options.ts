export interface ReducedMotionOptions {
  /**
   * Reports only what the operating system prefers and leaves out `motion.reducedMotion`. For code
   * that combines the configuration with an override of its own.
   */
  readonly systemOnly?: boolean | undefined;
}
