import type { TypeaheadController } from "@voloux/ui/core";

export interface DropdownMenuTypeaheadSession {
  readonly controller: TypeaheadController;
  readonly labels: readonly string[];
  lastMatchIndex: number;
}
