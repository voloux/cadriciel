export interface C2paCredential {
  readonly claimId: string;
  readonly contentSha256: string;
  readonly agentNhi: string;
  readonly modelSnapshot: string;
  readonly mediaType: "text" | "image" | "audio" | "video";
  readonly disclosureNotice: string;
  readonly timestampIso: string;
  readonly signature: string;
}
