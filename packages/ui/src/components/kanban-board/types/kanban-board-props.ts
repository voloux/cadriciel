import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { KanbanColumn } from "./kanban-column.js";
import type { KanbanMoveEvent } from "./kanban-move-event.js";

export interface KanbanBoardProps {
  readonly columns: readonly KanbanColumn[];
  readonly onMoveCard?: ((event: KanbanMoveEvent) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
