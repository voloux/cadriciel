import type { AgentSpecManifest, CallerPrincipal } from "../../contracts/index.js";
import type { WorkflowDagNode } from "./workflow_dag_node.js";

export interface AgentRunInput {
  readonly runId?: string;
  readonly manifest: AgentSpecManifest;
  readonly callerPrincipal: CallerPrincipal;
  readonly userPrompt: string;
  readonly workflowNodes?: readonly WorkflowDagNode[];
  readonly planSubtasks?: ReadonlyArray<{
    readonly id: string;
    readonly objective: string;
    readonly maxCostUsd: number;
  }>;
  readonly simulateCrashAfterToolCall?: boolean;
  readonly resumeFromRunId?: string;
}
