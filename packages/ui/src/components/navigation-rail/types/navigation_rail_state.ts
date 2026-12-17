export interface NavigationRailState {
  readonly activeId: string;
  readonly activeIndex: number;
  readonly firstEnabledIndex: number;
  readonly disabledIndices: readonly number[];
  readonly expanded: boolean;
  readonly pressedId: string | null;
}
