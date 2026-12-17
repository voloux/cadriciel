export interface CarouselState {
  readonly activeIndex: number;
  readonly hovered: boolean;
  readonly focused: boolean;
  readonly prevHovered: boolean;
  readonly prevPressed: boolean;
  readonly prevFocused: boolean;
  readonly nextHovered: boolean;
  readonly nextPressed: boolean;
  readonly nextFocused: boolean;
}
