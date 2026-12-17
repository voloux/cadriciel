export abstract class BaseModel<TState> {
  readonly #initialState: TState;
  readonly #listeners = new Set<() => void>();
  #state: TState;
  #silentDepth = 0;

  constructor(initialState: TState) {
    this.#initialState = initialState;
    this.#state = initialState;
  }

  getState(): Readonly<TState> {
    return this.#state;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return (): void => {
      this.#listeners.delete(listener);
    };
  }

  reset(nextInitialState?: TState): void {
    const target = nextInitialState ?? this.#initialState;
    this.setState(target);
  }

  runSilent<TResult>(fn: () => TResult): TResult {
    this.#silentDepth += 1;
    try {
      return fn();
    } finally {
      this.#silentDepth -= 1;
    }
  }

  static #isPlainObject(value: object): boolean {
    const proto: unknown = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }

  static #statesEqual(left: unknown, right: unknown, depth = 0): boolean {
    if (Object.is(left, right)) {
      return true;
    }
    if (
      depth >= 6 ||
      typeof left !== "object" ||
      typeof right !== "object" ||
      left === null ||
      right === null
    ) {
      return false;
    }
    if (Array.isArray(left) || Array.isArray(right)) {
      if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
        return false;
      }
      for (let i = 0; i < left.length; i += 1) {
        if (!BaseModel.#statesEqual(left[i], right[i], depth + 1)) {
          return false;
        }
      }
      return true;
    }
    if (left instanceof Date || right instanceof Date) {
      return (
        left instanceof Date && right instanceof Date && Object.is(left.getTime(), right.getTime())
      );
    }
    if (left instanceof Set || right instanceof Set) {
      if (!(left instanceof Set) || !(right instanceof Set) || left.size !== right.size) {
        return false;
      }
      for (const item of left) {
        if (!right.has(item)) {
          return false;
        }
      }
      return true;
    }
    if (left instanceof Map || right instanceof Map) {
      if (!(left instanceof Map) || !(right instanceof Map) || left.size !== right.size) {
        return false;
      }
      for (const [key, val] of left) {
        if (!right.has(key) || !BaseModel.#statesEqual(val, right.get(key), depth + 1)) {
          return false;
        }
      }
      return true;
    }
    if (!BaseModel.#isPlainObject(left) || !BaseModel.#isPlainObject(right)) {
      return false;
    }
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    if (leftKeys.length !== rightKeys.length) {
      return false;
    }
    for (const key of leftKeys) {
      if (
        !Object.hasOwn(right, key) ||
        !BaseModel.#statesEqual(Reflect.get(left, key), Reflect.get(right, key), depth + 1)
      ) {
        return false;
      }
    }
    return true;
  }

  protected setState(next: TState): void {
    if (BaseModel.#statesEqual(this.#state, next)) {
      return;
    }
    this.#state = next;
    this.#notify();
  }

  protected updateState(updater: (prev: Readonly<TState>) => TState): void {
    const resolved = updater(this.#state);
    if (BaseModel.#statesEqual(this.#state, resolved)) {
      return;
    }
    this.#state = resolved;
    this.#notify();
  }

  protected syncStateSilent(updater: (prev: Readonly<TState>) => TState): void {
    const resolved = updater(this.#state);
    if (!BaseModel.#statesEqual(this.#state, resolved)) {
      this.#state = resolved;
    }
  }

  #notify(): void {
    if (this.#silentDepth > 0) {
      return;
    }
    for (const listener of this.#listeners) {
      listener();
    }
  }
}
