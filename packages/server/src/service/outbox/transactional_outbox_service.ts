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
  readonly #defaultMaxAttempts: number;

  constructor(options: {
    readonly database: RelationalStorePort;
    readonly broker: BrokerPort;
    readonly ambientContext: AmbientContextStore;
    readonly clock: ClockPort;
    readonly ids: IdGeneratorPort;
    readonly defaultMaxAttempts?: number;
  }) {
    this.#database = options.database;
    this.#broker = options.broker;
    this.#ambientContext = options.ambientContext;
    this.#clock = options.clock;
    this.#ids = options.ids;
    const rawDefault = options.defaultMaxAttempts ?? 8;
    this.#defaultMaxAttempts =
      Number.isFinite(rawDefault) && rawDefault >= 1 ? Math.floor(rawDefault) : 8;
  }

  async publish(
    topic: string,
    payload: unknown,
    options: {
      readonly schema?: AnySchemaNode;
      readonly partitionKey?: string;
      readonly maxAttempts?: number;
      readonly headers?: Readonly<Record<string, string>>;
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
      readonly headers?: Readonly<Record<string, string>>;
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
      readonly headers?: Readonly<Record<string, string>>;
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
    const traceHeaders: Readonly<Record<string, string>> =
      frame === undefined
        ? {}
        : { ...TraceContextPropagator.serialize(frame, this.#clock.monotonicMs()) };
    const headers: Record<string, string> = { ...options.headers, ...traceHeaders };
    const nowMs = this.#clock.nowMs();

    const rawMaxAttempts = options.maxAttempts ?? this.#defaultMaxAttempts;
    const maxAttempts =
      Number.isFinite(rawMaxAttempts) && rawMaxAttempts >= 1
        ? Math.floor(rawMaxAttempts)
        : this.#defaultMaxAttempts;

    const hasDelay =
      options.delayMs !== undefined && Number.isFinite(options.delayMs) && options.delayMs > 0;
    const deliverAfterMs =
      options.delayMs !== undefined && Number.isFinite(options.delayMs)
        ? nowMs + Math.max(0, options.delayMs)
        : undefined;

    const record: OutboxMessageRecord = {
      id: this.#ids.nextId(),
      topic,
      kind,
      payload: validatedPayload,
      headers,
      ...(options.partitionKey === undefined ? {} : { partitionKey: options.partitionKey }),
      ...(options.priority === undefined ? {} : { priority: options.priority }),
      ...(deliverAfterMs === undefined ? {} : { deliverAfterMs }),
      attempts: 0,
      maxAttempts,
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

    if (hasDelay) {
      return ok(record);
    }

    const published = await this.#broker.publish(record);
    if (!published.ok) {
      return ok(record);
    }
    const updated = await this.#database.updateOutboxMessage(record.id, {
      status: "dispatched",
      attempts: 1,
    });
    if (!updated.ok) {
      return err(updated.error);
    }
    return ok({ ...record, status: "dispatched", attempts: 1 });
  }
}
