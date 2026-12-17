export interface SemanticDriftScore {
  readonly goalAdherence: number;
  readonly citationGroundedness: number;
  readonly userFrustration: number;
  readonly escalated: boolean;
  readonly reason?: string;
}
