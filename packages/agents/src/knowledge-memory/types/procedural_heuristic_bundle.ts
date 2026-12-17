export interface ProceduralHeuristicBundle {
  readonly name: string;
  readonly version: string;
  readonly digestSha256: string;
  readonly rules: readonly string[];
  readonly counterExamples: readonly string[];
  readonly promotedByGateId: string;
  readonly promotedAtIso: string;
}
