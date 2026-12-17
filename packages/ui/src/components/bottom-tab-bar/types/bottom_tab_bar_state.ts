export interface BottomTabBarState {
  readonly activeId: string;
  readonly activeIndex: number;
  readonly firstEnabledIndex: number;
  readonly disabledIndices: readonly number[];
  readonly scrubIndicatorX: number | null;
}
