export interface ReplayDiffReport {
  readonly originalRunId: string;
  readonly forkedFromStep: number;
  readonly originalOutput: string;
  readonly forkedOutput: string;
  readonly outputChanged: boolean;
  readonly costDeltaUsd: number;
  readonly toolCallsReplayedFromMock: number;
  readonly piiRedactedBeforeReplay: boolean;
}
