import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";

export interface BucketPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly putObject: (
    bucket: string,
    key: string,
    data: Uint8Array,
    options?: {
      readonly contentType?: string;
      readonly metadata?: Readonly<Record<string, string>>;
    },
  ) => Promise<Result<{ readonly versionId: string; readonly byteLength: number }, PlatformFault>>;
  readonly getObject: (
    bucket: string,
    key: string,
    versionId?: string,
  ) => Promise<
    Result<
      {
        readonly data: Uint8Array;
        readonly versionId: string;
        readonly contentType?: string;
        readonly metadata?: Readonly<Record<string, string>>;
      } | null,
      PlatformFault
    >
  >;
  readonly deleteObject: (bucket: string, key: string) => Promise<Result<boolean, PlatformFault>>;
  readonly listObjects: (
    bucket: string,
    prefix?: string,
  ) => Promise<Result<readonly string[], PlatformFault>>;
}
