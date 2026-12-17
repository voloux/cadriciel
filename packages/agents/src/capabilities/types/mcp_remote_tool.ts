import type { SideEffectClass } from "../../contracts/index.js";

export interface McpRemoteTool {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly outputSchema?: Readonly<Record<string, unknown>>;
  readonly untrustedAnnotations?: {
    readonly readOnlyHint?: boolean;
    readonly destructiveHint?: boolean;
  };
  readonly authoritativeSideEffect?: SideEffectClass;
}
