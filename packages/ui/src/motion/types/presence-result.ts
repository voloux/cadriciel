export interface PresenceResult {
  readonly isMounted: boolean;
  readonly phase: "entering" | "entered" | "exiting" | "exited";
  readonly onExitComplete: () => void;
}
