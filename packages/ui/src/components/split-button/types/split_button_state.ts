export interface SplitButtonState {
  readonly menuOpen: boolean;
  readonly activeIndex: number;
  readonly primaryHovered: boolean;
  readonly primaryPressed: boolean;
  readonly primaryFocused: boolean;
  readonly triggerHovered: boolean;
  readonly triggerPressed: boolean;
  readonly triggerFocused: boolean;
  readonly pressedItemId: string | null;
  readonly focusedItemId: string | null;
  readonly disabled: boolean;
  readonly loading: boolean;
}
