export abstract class ValueObject<TProps extends Readonly<Record<string, unknown>>> {
  protected readonly props: Readonly<TProps>;

  protected constructor(props: TProps) {
    this.props = ValueObject.#deepFreeze(structuredClone(props));
  }

  equals(other: ValueObject<TProps> | null | undefined): boolean {
    if (other === null || other === undefined) {
      return false;
    }
    if (Object.getPrototypeOf(this) !== Object.getPrototypeOf(other)) {
      return false;
    }
    return ValueObject.#deepEquals(this.props, other.props);
  }

  toProps(): Readonly<TProps> {
    return this.props;
  }

  static #deepFreeze<TValue>(value: TValue): TValue {
    if (typeof value !== "object" || value === null) {
      return value;
    }
    Object.freeze(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        ValueObject.#deepFreeze(item);
      }
      return value;
    }
    for (const entryValue of Object.values(value)) {
      ValueObject.#deepFreeze(entryValue);
    }
    return value;
  }

  static #deepEquals(left: unknown, right: unknown): boolean {
    if (Object.is(left, right)) {
      return true;
    }
    if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) {
      return false;
    }
    if (Array.isArray(left) !== Array.isArray(right)) {
      return false;
    }
    if (Array.isArray(left) && Array.isArray(right)) {
      if (left.length !== right.length) {
        return false;
      }
      for (const [index, leftItem] of left.entries()) {
        if (!ValueObject.#deepEquals(leftItem, right[index])) {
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
      if (!rightRecord.has(key) || !ValueObject.#deepEquals(leftVal, rightRecord.get(key))) {
        return false;
      }
    }
    return true;
  }
}
