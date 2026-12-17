import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";
import type { OutboxMessageRecord } from "../types/outbox_message_record.js";

export interface BrokerPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly ping: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
  readonly publish: (message: OutboxMessageRecord) => Promise<Result<void, PlatformFault>>;
  readonly subscribe: (
    topic: string,
    handler: (message: OutboxMessageRecord) => Promise<Result<void, PlatformFault>>,
  ) => () => void;
  readonly publishToDlq: (
    message: OutboxMessageRecord,
    reason: string,
  ) => Promise<Result<void, PlatformFault>>;
  readonly getDlqMessages: (
    topic?: string,
  ) => Promise<Result<readonly OutboxMessageRecord[], PlatformFault>>;
  readonly replayDlq: (messageId: string) => Promise<Result<boolean, PlatformFault>>;
  readonly pauseConsumption: () => void;
  readonly resumeConsumption: () => void;
  readonly dispose: () => Promise<void>;
}
