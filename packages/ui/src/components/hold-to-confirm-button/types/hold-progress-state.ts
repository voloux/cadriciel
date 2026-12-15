export interface HoldProgressState {
  readonly holding: boolean;
  readonly confirmed: boolean;
  readonly progress: number;
  readonly startHold: () => void;
  readonly cancelHold: () => void;
}
