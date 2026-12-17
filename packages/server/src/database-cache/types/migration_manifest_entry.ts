export interface MigrationManifestEntry {
  readonly version: string;
  readonly name: string;
  readonly checksum: string;
}
