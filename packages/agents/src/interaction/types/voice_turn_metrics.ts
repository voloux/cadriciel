export interface VoiceTurnMetrics {
  readonly architecture: "cascaded" | "native-speech-to-speech";
  readonly timeToFirstAudioMs: number;
  readonly bargeInCancelMs?: number;
  readonly interrupted: boolean;
  readonly spokenText: string;
  readonly truncatedText?: string;
}
