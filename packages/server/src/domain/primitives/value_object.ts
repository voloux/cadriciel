export abstract class ValueObject<TProps extends Readonly<Record<string, unknown>>> {
  protected readonly props: Readonly<TProps>;

  protected constructor(props: TProps) {
    this.props = ValueObject.#cloneAndFreezeProps(props);
  }

  equals(other: ValueObject<TProps> | null | undefined): boolean {
    if (other === null || other === undefined) {
      return false;
    }
    if (Object.getPrototypeOf(this) !== Object.getPrototypeOf(other)) {
      return false;
    }
    return ValueObject.#deepEquals(this.props, other.props, new WeakMap());
  }

  toProps(): Readonly<TProps> {
    return ValueObject.#cloneAndFreezeProps(this.props);
  }

  static #cloneAndFreezeProps<TProps extends Readonly<Record<string, unknown>>>(
    props: TProps,
  ): Readonly<TProps> {
    const seen = new WeakMap<object, unknown>();
    const clonedProps = { ...props };
    seen.set(props, clonedProps);
    for (const [key, entryValue] of Object.entries(props)) {
      Reflect.set(clonedProps, key, ValueObject.#cloneValue(entryValue, seen));
    }
    return ValueObject.#deepFreeze(clonedProps, new WeakSet());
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
        cloned.push(ValueObject.#cloneValue(item, seen));
      }
      return cloned;
    }
    if (value instanceof Map) {
      const cloned = new Map<unknown, unknown>();
      seen.set(value, cloned);
      for (const [entryKey, entryValue] of value.entries()) {
        cloned.set(
          ValueObject.#cloneValue(entryKey, seen),
          ValueObject.#cloneValue(entryValue, seen),
        );
      }
      return cloned;
    }
    if (value instanceof Set) {
      const cloned = new Set<unknown>();
      seen.set(value, cloned);
      for (const entryValue of value.values()) {
        cloned.add(ValueObject.#cloneValue(entryValue, seen));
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
        cloned[key] = ValueObject.#cloneValue(entryValue, seen);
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
        ValueObject.#deepFreeze(item, seen);
      }
      return value;
    }
    if (value instanceof Map) {
      for (const [entryKey, entryValue] of value.entries()) {
        ValueObject.#deepFreeze(entryKey, seen);
        ValueObject.#deepFreeze(entryValue, seen);
      }
      return value;
    }
    if (value instanceof Set) {
      for (const entryValue of value.values()) {
        ValueObject.#deepFreeze(entryValue, seen);
      }
      return value;
    }
    for (const entryValue of Object.values(value)) {
      ValueObject.#deepFreeze(entryValue, seen);
    }
    return value;
  }

  static #deepEquals(
    left: unknown,
    right: unknown,
    visited: WeakMap<object, WeakSet<object>>,
  ): boolean {
    if (left === right || (Number.isNaN(left) && Number.isNaN(right))) {
      return true;
    }
    if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) {
      return false;
    }
    if (Object.getPrototypeOf(left) !== Object.getPrototypeOf(right)) {
      return false;
    }
    const leftSeen = visited.get(left);
    if (leftSeen?.has(right) === true) {
      return true;
    }
    const bucket = leftSeen ?? new WeakSet<object>();
    if (leftSeen === undefined) {
      visited.set(left, bucket);
    }
    bucket.add(right);

    const equal = ValueObject.#compareObjects(left, right, visited);
    if (!equal) {
      bucket.delete(right);
    }
    return equal;
  }

  static #compareObjects(
    left: object,
    right: object,
    visited: WeakMap<object, WeakSet<object>>,
  ): boolean {
    if (left instanceof ValueObject && right instanceof ValueObject) {
      return ValueObject.#deepEquals(left.props, right.props, visited);
    }
    if (left instanceof Date && right instanceof Date) {
      return Object.is(left.getTime(), right.getTime());
    }
    if (left instanceof RegExp && right instanceof RegExp) {
      return left.source === right.source && left.flags === right.flags;
    }
    if (left instanceof ArrayBuffer && right instanceof ArrayBuffer) {
      if (left.byteLength !== right.byteLength) {
        return false;
      }
      const leftBytes = new Uint8Array(left);
      const rightBytes = new Uint8Array(right);
      for (let index = 0; index < leftBytes.length; index += 1) {
        if (leftBytes[index] !== rightBytes[index]) {
          return false;
        }
      }
      return true;
    }
    if (ArrayBuffer.isView(left) && ArrayBuffer.isView(right)) {
      if (left.constructor !== right.constructor || left.byteLength !== right.byteLength) {
        return false;
      }
      const leftBytes = new Uint8Array(left.buffer, left.byteOffset, left.byteLength);
      const rightBytes = new Uint8Array(right.buffer, right.byteOffset, right.byteLength);
      for (let index = 0; index < leftBytes.length; index += 1) {
        if (leftBytes[index] !== rightBytes[index]) {
          return false;
        }
      }
      return true;
    }
    if (left instanceof Map && right instanceof Map) {
      if (left.size !== right.size) {
        return false;
      }
      const unmatchedRight = [...right.entries()];
      for (const [leftKey, leftVal] of left.entries()) {
        const matchIndex = unmatchedRight.findIndex(
          ([rightKey, rightVal]) =>
            ValueObject.#deepEquals(leftKey, rightKey, visited) &&
            ValueObject.#deepEquals(leftVal, rightVal, visited),
        );
        if (matchIndex === -1) {
          return false;
        }
        unmatchedRight.splice(matchIndex, 1);
      }
      return true;
    }
    if (left instanceof Set && right instanceof Set) {
      if (left.size !== right.size) {
        return false;
      }
      const unmatchedRight = [...right.values()];
      for (const leftItem of left.values()) {
        const matchIndex = unmatchedRight.findIndex((rightItem) =>
          ValueObject.#deepEquals(leftItem, rightItem, visited),
        );
        if (matchIndex === -1) {
          return false;
        }
        unmatchedRight.splice(matchIndex, 1);
      }
      return true;
    }
    if (Array.isArray(left) && Array.isArray(right)) {
      if (left.length !== right.length) {
        return false;
      }
      for (const [index, leftItem] of left.entries()) {
        if (!ValueObject.#deepEquals(leftItem, right[index], visited)) {
          return false;
        }
      }
      return true;
    }
    const leftEntries = Object.entries(left);
    const rightEntries = Object.entries(right);
    if (leftEntries.length !== rightEntries.length) {
      return false;
    }
    const rightRecord = new Map<string, unknown>(rightEntries);
    for (const [key, leftVal] of leftEntries) {
      if (
        !rightRecord.has(key) ||
        !ValueObject.#deepEquals(leftVal, rightRecord.get(key), visited)
      ) {
        return false;
      }
    }
    return true;
  }
}
