export interface LiveAnnouncement {
  readonly message: string;
  readonly politeness: "polite" | "assertive";
  readonly sequence: number;
}
