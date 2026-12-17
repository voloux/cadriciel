import { Entity } from "./entity.js";

import type { DomainEvent } from "../types/domain_event.js";

export abstract class AggregateRoot<
  TId extends string,
  TProps extends Readonly<Record<string, unknown>>,
  TEvent extends DomainEvent = DomainEvent,
> extends Entity<TId, TProps> {
  #version: number;
  readonly #uncommittedEvents: TEvent[] = [];

  protected constructor(id: TId, props: TProps, version = 1) {
    super(id, props);
    this.#version = version;
  }

  get version(): number {
    return this.#version;
  }

  protected incrementVersion(): number {
    this.#version += 1;
    return this.#version;
  }

  protected recordEvent(event: TEvent): void {
    this.#uncommittedEvents.push(Object.freeze({ ...event }));
  }

  peekEvents(): readonly TEvent[] {
    return [...this.#uncommittedEvents];
  }

  pullEvents(): readonly TEvent[] {
    const events = [...this.#uncommittedEvents];
    this.#uncommittedEvents.length = 0;
    return events;
  }

  clearEvents(): void {
    this.#uncommittedEvents.length = 0;
  }
}
