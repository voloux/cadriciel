export interface SidebarState {
  readonly collapsed: boolean;
  readonly openIds: readonly string[];
  readonly customWidth: number | null;
}
