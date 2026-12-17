import type { AuthenticatedActor, TransactionHandle } from "../../ports/index.js";

export interface ExecutionContextFrame {
  readonly correlationId: string;
  readonly traceId: string;
  readonly spanId: string;
  readonly parentSpanId?: string | undefined;
  readonly traceFlags?: string | undefined;
  readonly tracestate?: string | undefined;
  readonly baggage?: ReadonlyMap<string, string> | undefined;
  readonly requestScopeKey?: object | undefined;
  readonly tenantId: string | null;
  readonly tenantTier: string;
  readonly actor: AuthenticatedActor | null;
  readonly deadlineSignal: AbortSignal;
  readonly deadlineAtMonotonicMs: number;
  readonly idempotencyKey: string | null;
  readonly activeTransaction: TransactionHandle | null;
  readonly isPublicRoute: boolean;
  readonly recentWrites: Map<string, number>;
  readonly fencingTokens: Map<string, number>;
}
