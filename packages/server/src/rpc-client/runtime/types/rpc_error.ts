import type { FaultClass, FieldValidationIssue } from "../../../result-pipeline/index.js";

export interface RpcError<TCode extends string = string> {
  readonly code: TCode | string;
  readonly faultClass: FaultClass;
  readonly message: string;
  readonly statusCode: number;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly correlationId?: string;
  readonly fieldErrors?: readonly FieldValidationIssue[];
}
