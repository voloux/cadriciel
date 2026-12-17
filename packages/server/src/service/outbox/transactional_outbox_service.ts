import { TraceContextPropagator } from "../../execution-context/index.js";
import { err, ok, validationFault } from "../../result-pipeline/index.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { BrokerPort, OutboxMessageRecord, RelationalStorePort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AnySchemaNode } from "../../schema-engine/index.js";

export class TransactionalOutboxService {
  readonly #database: RelationalStorePort;
  readonly #broker: BrokerPort;
  readonly #ambientContext: AmbientContextStore;
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;

  constructor(options: {
    readonly database: RelationalStorePort;
    readonly broker: BrokerPort;
    readonly ambientContext: AmbientContextStore;
    readonly clock: ClockPort;
    readonly ids: IdGeneratorPort;
  }) {
    this.#database = options.database;
    this.#broker = options.broker;
    this.#ambientContext = options.ambientContext;
    this.#clock = options.clock;
    this.#ids = options.ids;
  }

  async publish(
    topic: string,
    payload: unknown,
    options: {
      readonly schema?: AnySchemaNode;
      readonly partitionKey?: string;
      readonly maxAttempts?: number;
    } = {},
  ): Promise<Result<OutboxMessageRecord, PlatformFault>> {
    return this.#stageOrSend("event", topic, payload, options);
  }

  async enqueue(
    jobName: string,
    payload: unknown,
    options: {
      readonly schema?: AnySchemaNode;
      readonly partitionKey?: string;
      readonly priority?: number;
      readonly delayMs?: number;
      readonly maxAttempts?: number;
    } = {},
  ): Promise<Result<OutboxMessageRecord, PlatformFault>> {
    return this.#stageOrSend("job", jobName, payload, options);
  }

  async #stageOrSend(
    kind: "event" | "job",
    topic: string,
    payload: unknown,
    options: {
      readonly schema?: AnySchemaNode;
      readonly partitionKey?: string;
      readonly priority?: number;
      readonly delayMs?: number;
      readonly maxAttempts?: number;
    },
  ): Promise<Result<OutboxMessageRecord, PlatformFault>> {
    let validatedPayload = payload;
    if (options.schema !== undefined) {
      const parsed = options.schema.parse(payload);
      if (!parsed.ok) {
        return err(
          validationFault(parsed.error, `Outbox payload validation failed for "${topic}".`),
        );
      }
      validatedPayload = parsed.value;
    }

    const frame = this.#ambientContext.getCurrent();
    const headers: Record<string, string> =
      frame === undefined ? {} : { ...TraceContextPropagator.serialize(frame) };
    const nowMs = this.#clock.nowMs();

    const record: OutboxMessageRecord = {
      id: this.#ids.nextId(),
      topic,
      kind,
      payload: validatedPayload,
      headers,
      ...(options.partitionKey === undefined ? {} : { partitionKey: options.partitionKey }),
      ...(options.priority === undefined ? {} : { priority: options.priority }),
      ...(options.delayMs === undefined ? {} : { deliverAfterMs: nowMs + options.delayMs }),
      attempts: 0,
      maxAttempts: options.maxAttempts ?? 8,
      status: "pending",
      createdAtMs: nowMs,
    };

    const activeTx = frame?.activeTransaction ?? null;
    if (activeTx !== null) {
      activeTx.stageOutboxMessage(record);
      return ok(record);
    }

    const appended = await this.#database.appendOutboxMessages([record]);
    if (!appended.ok) {
      return err(appended.error);
    }
    const published = await this.#broker.publish(record);
    if (!published.ok) {
      return ok(record);
    }
    await this.#database.updateOutboxMessage(record.id, { status: "dispatched", attempts: 1 });
    return ok({ ...record, status: "dispatched", attempts: 1 });
  }
}
