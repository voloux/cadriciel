import type { AuditEntryRecord } from "./audit_entry_record.js";
import type { IsolationLevel } from "./isolation_level.js";
import type { OutboxMessageRecord } from "./outbox_message_record.js";

export interface TransactionHandle {
  readonly id: string;
  readonly isolation: IsolationLevel;
  readonly depth: number;
  readonly onCommit: (hook: () => Promise<void> | void) => void;
  readonly onRollback: (hook: () => Promise<void> | void) => void;
  readonly stageOutboxMessage: (record: OutboxMessageRecord) => void;
  readonly stageAuditRecord: (record: AuditEntryRecord) => void;
  readonly getStagedOutboxMessages: () => readonly OutboxMessageRecord[];
  readonly getStagedAuditRecords: () => readonly AuditEntryRecord[];
}
