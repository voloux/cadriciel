import type { OperationsChecklistItem } from "../types/operations_checklist_item.ts";

export const operationsInitialChecklist: readonly OperationsChecklistItem[] = [
  { id: "c1", label: "1. Validate voloux.config.json schema" },
  { id: "c2", label: "2. Run WCAG 2.2 + APCA contrast audit" },
  { id: "c3", label: "3. Promote compiled tokens to edge CDN" },
  { id: "c4", label: "4. Notify release channels" },
];
