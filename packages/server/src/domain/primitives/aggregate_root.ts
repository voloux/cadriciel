import { Entity } from "./entity.js";
import { ValueObject } from "./value_object.js";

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
    if (!Number.isInteger(version) || version < 1) {
      throw new RangeError("AggregateRoot version must be a positive integer >= 1.");
    }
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
    const seen = new WeakMap<object, unknown>();
    const clonedEvent = { ...event };
    seen.set(event, clonedEvent);
    for (const [key, entryValue] of Object.entries(event)) {
      Reflect.set(clonedEvent, key, AggregateRoot.#cloneValue(entryValue, seen));
    }
    this.#uncommittedEvents.push(AggregateRoot.#deepFreeze(clonedEvent, new WeakSet()));
  }

  peekEvents(): readonly TEvent[] {
    return Object.freeze([...this.#uncommittedEvents]);
  }

  pullEvents(): readonly TEvent[] {
    const events = Object.freeze([...this.#uncommittedEvents]);
    this.#uncommittedEvents.length = 0;
    return events;
  }

  clearEvents(): void {
    this.#uncommittedEvents.length = 0;
  }

  static #cloneValue(value: unknown, seen: WeakMap<object, unknown>): unknown {
    if (typeof value !== "object" || value === null) {
      return value;
    }
    if (seen.has(value)) {
      return seen.get(value);
    }
    if (value instanceof ValueObject) {
      return value;
    }
    if (value instanceof Date) {
      const cloned = new Date(value);
      seen.set(value, cloned);
      return cloned;
    }
    if (value instanceof RegExp) {
      const cloned = new RegExp(value.source, value.flags);
      cloned.lastIndex = value.lastIndex;
      seen.set(value, cloned);
      return cloned;
    }
    if (value instanceof ArrayBuffer) {
      const cloned = value.slice(0, value.byteLength);
      seen.set(value, cloned);
      return cloned;
    }
    if (ArrayBuffer.isView(value)) {
      const cloned = structuredClone(value);
      seen.set(value, cloned);
      return cloned;
    }
    if (Array.isArray(value)) {
      const cloned: unknown[] = [];
      seen.set(value, cloned);
      for (const item of value) {
        cloned.push(AggregateRoot.#cloneValue(item, seen));
      }
      return cloned;
    }
    if (value instanceof Map) {
      const cloned = new Map<unknown, unknown>();
      seen.set(value, cloned);
      for (const [entryKey, entryValue] of value.entries()) {
        cloned.set(
          AggregateRoot.#cloneValue(entryKey, seen),
          AggregateRoot.#cloneValue(entryValue, seen),
        );
      }
      return cloned;
    }
    if (value instanceof Set) {
      const cloned = new Set<unknown>();
      seen.set(value, cloned);
      for (const entryValue of value.values()) {
        cloned.add(AggregateRoot.#cloneValue(entryValue, seen));
      }
      return cloned;
    }
    const proto: unknown = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const cloned: Record<string, unknown> = {};
      if (proto === null) {
        Object.setPrototypeOf(cloned, null);
      }
      seen.set(value, cloned);
      for (const [key, entryValue] of Object.entries(value)) {
        cloned[key] = AggregateRoot.#cloneValue(entryValue, seen);
      }
      return cloned;
    }
    return value;
  }

  static #deepFreeze<TValue>(value: TValue, seen: WeakSet<object>): TValue {
    if (typeof value !== "object" || value === null) {
      return value;
    }
    if (seen.has(value)) {
      return value;
    }
    seen.add(value);
    if (ArrayBuffer.isView(value)) {
      return value;
    }
    Object.freeze(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        AggregateRoot.#deepFreeze(item, seen);
      }
      return value;
    }
    if (value instanceof Map) {
      for (const [entryKey, entryValue] of value.entries()) {
        AggregateRoot.#deepFreeze(entryKey, seen);
        AggregateRoot.#deepFreeze(entryValue, seen);
      }
      return value;
    }
    if (value instanceof Set) {
      for (const entryValue of value.values()) {
        AggregateRoot.#deepFreeze(entryValue, seen);
      }
      return value;
    }
    for (const entryValue of Object.values(value)) {
      AggregateRoot.#deepFreeze(entryValue, seen);
    }
    return value;
  }
}
