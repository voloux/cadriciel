export class SingleflightGroup {
  readonly #inFlight = new Map<string, Promise<unknown>>();

  async execute<TResult>(
    key: string,
    loader: () => Promise<TResult>,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<TResult> {
    const signal = options?.signal;
    if (signal?.aborted === true) {
      throw SingleflightGroup.#abortError(signal);
    }

    const existing = this.#inFlight.get(key);
    if (existing !== undefined) {
      const result = await SingleflightGroup.#awaitWithSignal(existing, signal);
      SingleflightGroup.#assertFromLoader(loader, result);
      return result;
    }

    const slot: { promise?: Promise<unknown> } = {};
    const runShared = async (): Promise<unknown> => {
      try {
        await Promise.resolve();
        return await loader();
      } finally {
        if (slot.promise !== undefined && this.#inFlight.get(key) === slot.promise) {
          this.#inFlight.delete(key);
        }
      }
    };

    const sharedPromise = runShared();
    slot.promise = sharedPromise;
    this.#inFlight.set(key, sharedPromise);

    const observe = async (): Promise<void> => {
      try {
        await sharedPromise;
      } catch {
        // Rejection is delivered to any non-aborted caller awaiting sharedPromise.
      }
    };
    void observe();

    const result = await SingleflightGroup.#awaitWithSignal(sharedPromise, signal);
    SingleflightGroup.#assertFromLoader(loader, result);
    return result;
  }

  forget(key: string): void {
    this.#inFlight.delete(key);
  }

  get inFlightCount(): number {
    return this.#inFlight.size;
  }

  static async #awaitWithSignal<TValue>(
    promise: Promise<TValue>,
    signal: AbortSignal | undefined,
  ): Promise<TValue> {
    if (signal === undefined) {
      return promise;
    }
    if (signal.aborted) {
      throw SingleflightGroup.#abortError(signal);
    }
    let onAbort: (() => void) | undefined;
    const abortPromise = new Promise<never>((_resolve, reject) => {
      onAbort = (): void => {
        reject(SingleflightGroup.#abortError(signal));
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });
    try {
      return await Promise.race([promise, abortPromise]);
    } finally {
      if (onAbort !== undefined) {
        signal.removeEventListener("abort", onAbort);
      }
    }
  }

  static #abortError(signal: AbortSignal): Error {
    const reason: unknown = signal.reason;
    if (reason instanceof Error) {
      return reason;
    }
    const message =
      typeof reason === "string" && reason.length > 0
        ? reason
        : "Singleflight wait aborted by AbortSignal.";
    return new DOMException(message, "AbortError");
  }

  static #assertFromLoader<TResult>(
    _loader: () => Promise<TResult>,
    _value: unknown,
  ): asserts _value is TResult {
    // Callers sharing a singleflight key agree on the loader's value type.
  }
}
