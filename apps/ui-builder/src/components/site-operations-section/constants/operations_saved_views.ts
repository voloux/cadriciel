import type { OperationsSavedViews } from "../types/operations_saved_views.ts";

export const operationsSavedViews: OperationsSavedViews = [
  { id: "all", label: "All Services", filters: [] },
  {
    id: "degraded",
    label: "Needs Attention",
    filters: [{ id: "f-deg", facetId: "status", operator: "is", value: "Degraded" }],
  },
];
