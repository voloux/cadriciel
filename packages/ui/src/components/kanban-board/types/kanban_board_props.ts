import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { KanbanColumn } from "./kanban_column.js";
import type { KanbanMoveEvent } from "./kanban_move_event.js";

export interface KanbanBoardProps {
  readonly columns: readonly KanbanColumn[];
  readonly onMoveCard?: ((event: KanbanMoveEvent) => void) | undefined;
  readonly onMoveColumn?: ((columnId: string, toIndex: number) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
