import type { VirtualWindow } from "@voloux/ui/core";

export interface ListState {
  readonly scrollOffset: number;
  readonly measuredViewportWidth: number | null;
  readonly measuredViewportHeight: number | null;
  readonly virtualWindow: VirtualWindow;
  readonly activeIndex: number;
  readonly selectedIds: readonly string[];
}
