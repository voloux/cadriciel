export interface MapMarker {
  readonly id: string;
  readonly label: string;
  readonly lat: number;
  readonly lng: number;
  readonly description?: string | undefined;
  readonly clusterCount?: number | undefined;
}
