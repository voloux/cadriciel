import type { OperationsKanbanColumns } from "../types/operations_kanban_columns.ts";

export const operationsInitialKanban: OperationsKanbanColumns = [
  {
    id: "backlog",
    title: "Planned",
    cards: [
      { id: "k1", title: "Audit APCA strict mode across dark presets" },
      { id: "k2", title: "Publish Tailwind v4 token emitter" },
    ],
  },
  {
    id: "progress",
    title: "In Progress",
    cards: [
      { id: "k3", title: "Verify concentric radius nesting on cards" },
      { id: "k4", title: "Tune spring damping for bottom sheets" },
    ],
  },
  {
    id: "shipped",
    title: "Shipped",
    cards: [{ id: "k5", title: "Launch interactive Voloux UI Builder" }],
  },
];
