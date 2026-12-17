import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { AuditEntryRecord, CryptoProviderPort } from "../../ports/index.js";

export interface AuditLedgerOptions {
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
  readonly ambientContext: AmbientContextStore;
  readonly crypto?: CryptoProviderPort;
  readonly signProfile?: string;
  readonly initialLastRecordHash?: string;
  readonly maxInMemoryRecords?: number;
  readonly persistRecord?: (record: AuditEntryRecord) => Promise<void> | void;
  readonly requireSignaturesOnVerify?: boolean;
}
