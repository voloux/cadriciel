export interface AuditEntryRecord {
  readonly id: string;
  readonly timestamp: string;
  readonly tenantId: string | null;
  readonly actorId: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly beforeHash: string | null;
  readonly afterHash: string | null;
  readonly traceId: string;
  readonly previousRecordHash?: string;
  readonly signature?: string;
  readonly keyId?: string;
}
