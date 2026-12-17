import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";

export interface SearchPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly indexDocument: (
    indexName: string,
    id: string,
    document: Readonly<Record<string, unknown>>,
    vector?: readonly number[],
  ) => Promise<Result<void, PlatformFault>>;
  readonly search: (
    indexName: string,
    query: {
      readonly text?: string;
      readonly vector?: readonly number[];
      readonly tenantId?: string;
      readonly limit?: number;
    },
  ) => Promise<
    Result<
      ReadonlyArray<{
        readonly id: string;
        readonly score: number;
        readonly document: Readonly<Record<string, unknown>>;
      }>,
      PlatformFault
    >
  >;
  readonly removeDocument: (
    indexName: string,
    id: string,
  ) => Promise<Result<boolean, PlatformFault>>;
}
