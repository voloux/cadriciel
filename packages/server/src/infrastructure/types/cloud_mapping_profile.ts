export interface CloudMappingProfile {
  readonly name: string;
  readonly cloud: "aws" | "gcp" | "azure" | "kubernetes" | "local";
  readonly region: string;
  readonly environment: string;
  readonly tags: Readonly<Record<string, string>>;
  readonly resourceOverrides?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
}
