export interface PresenceResult {
  readonly isMounted: boolean;
  readonly phase: "entering" | "entered" | "exiting" | "exited";
  readonly onExitComplete: () => void;
  /** Props applied to exiting containers so controls cannot be activated mid-exit. */
  readonly exitingProps: {
    readonly inert?: boolean | undefined;
    readonly style?: { readonly pointerEvents: "none" } | undefined;
  };
  /**
   * Declarative presence state attributes (`data-open`, `data-starting-style`,
   * `data-ending-style`).
   */
  readonly dataAttributes: Readonly<Record<string, string | undefined>>;
}
