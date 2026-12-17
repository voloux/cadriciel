export interface WorkflowDagNode {
  readonly id: string;
  readonly dependsOn: readonly string[];
  readonly timeoutMs: number;
  readonly outputSchema?: Readonly<Record<string, unknown>>;
  readonly execute: (
    inputs: Readonly<Record<string, unknown>>,
    signal: AbortSignal,
  ) => Promise<unknown>;
}
