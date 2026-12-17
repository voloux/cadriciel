export interface HaFailoverReport {
  readonly primaryRegion: string;
  readonly secondaryRegion: string;
  readonly activeZonesCount: number;
  readonly rpoSeconds: number;
  readonly rtoSeconds: number;
  readonly checkpointsRecovered: number;
  readonly auditEntriesVerified: boolean;
  readonly passedSla: boolean;
}
