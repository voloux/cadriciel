export interface AudioFrame {
  readonly sequence: number;
  readonly timestampMs: number;
  readonly isSpeech: boolean;
  readonly energyDb: number;
  readonly transcriptHint?: string;
}
