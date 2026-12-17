import type { PolicyCheckpoint } from "./policy_checkpoint.js";
import type { ToolDescriptor } from "./tool_descriptor.js";

export interface PolicyEvaluationContext {
  readonly checkpoint: PolicyCheckpoint;
  readonly actorNhi: string;
  readonly subjectUserId?: string;
  readonly tenantId: string;
  readonly payload: unknown;
  readonly tool?: ToolDescriptor;
}
