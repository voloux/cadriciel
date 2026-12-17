export interface DomainEvent<TType extends string = string, TPayload = unknown> {
  readonly eventId: string;
  readonly eventType: TType;
  readonly aggregateId: string;
  readonly aggregateType: string;
  readonly occurredAtMs: number;
  readonly version: number;
  readonly payload: TPayload;
}
