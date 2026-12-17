export interface SearchInputState {
  readonly value: string;
  readonly controlled: boolean;
  readonly focused: boolean;
  readonly hovered: boolean;
  readonly listOpen: boolean;
  readonly activeIndex: number;
  readonly disabled: boolean;
  readonly invalid: boolean;
}
