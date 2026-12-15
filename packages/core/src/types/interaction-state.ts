export interface InteractionState {
  readonly visualState:
    | "rest"
    | "hover"
    | "press"
    | "focus"
    | "selected"
    | "disabled"
    | "loading"
    | "invalid";
  readonly hovered: boolean;
  readonly pressed: boolean;
  readonly focused: boolean;
  readonly focusVisible: boolean;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly loading: boolean;
  readonly invalid: boolean;
  readonly pointerType: "fine" | "coarse";
  readonly pressOriginX: number | null;
  readonly pressOriginY: number | null;
  readonly pressCancelledByDrag: boolean;
  readonly holdProgress: number;
  readonly holdMilestone: 0 | 25 | 50 | 75 | 100;
  readonly holdConfirmed: boolean;
}
