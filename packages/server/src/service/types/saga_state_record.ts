export interface SagaStateRecord {
  readonly sagaId: string;
  readonly name: string;
  readonly status: "running" | "completed" | "compensating" | "compensated" | "failed";
  readonly completedSteps: readonly string[];
  readonly compensatedSteps: readonly string[];
  readonly failedCompensations?: ReadonlyArray<{
    readonly stepName: string;
    readonly reason: string;
    readonly attempts: number;
  }>;
  readonly updatedAtIso: string;
  readonly failureReason?: string;
}
