import type { HapticEvent } from "@voloux/ui/motion";

import type { KanbanMoveEvent } from "./kanban_move_event.js";

export interface KanbanDragContext {
  readonly dndEnabled: boolean;
  readonly activationDistancePx: number;
  readonly touchLongPressToDrag: boolean;
  readonly autoScrollEdgePx: number;
  readonly longPressDelayMs: number;
  readonly isRtl: boolean;
  readonly reducedMotion: boolean;
  readonly boardNode: unknown;
  readonly columnNodes: ReadonlyMap<string, unknown>;
  readonly cardNodes: ReadonlyMap<string, unknown>;
  readonly onMoveCard?: ((event: KanbanMoveEvent) => void) | undefined;
  readonly onMoveColumn?: ((columnId: string, toIndex: number) => void) | undefined;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}
