import type { TabsDragVisual } from "./tabs_drag_visual.js";
import type { TabsPanelDirection } from "./tabs_panel_direction.js";

export interface TabsState {
  readonly orderedValues: readonly string[];
  readonly activeValue: string | undefined;
  readonly activeIndex: number;
  readonly firstEnabledIndex: number;
  readonly disabledIndices: readonly number[];
  readonly hoveredValue: string | null;
  readonly dragVisual: TabsDragVisual | null;
  readonly panelDirection: TabsPanelDirection;
}
