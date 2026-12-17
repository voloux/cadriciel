export interface LayeredConfigSources {
  readonly environment: "development" | "staging" | "production" | "test";
  readonly defaults?: Readonly<Record<string, unknown>>;
  readonly baseFile?: Readonly<Record<string, unknown>>;
  readonly envOverlay?: Readonly<Record<string, unknown>>;
  readonly secretValues?: Readonly<Record<string, unknown>>;
  readonly envVars?: Readonly<Record<string, string | undefined>>;
  readonly dynamicOverrides?: Readonly<Record<string, unknown>>;
}
