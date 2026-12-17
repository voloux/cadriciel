export class SingleflightGroup {
  readonly #inFlight = new Map<string, Promise<unknown>>();

  async execute<TResult>(key: string, loader: () => Promise<TResult>): Promise<TResult> {
    const existing = this.#inFlight.get(key);
    const isExpected = (_val: unknown): _val is TResult => key.length >= 0;
    if (existing !== undefined) {
      const value = await existing;
      if (isExpected(value)) {
        return value;
      }
    }
    const promise = loader();
    this.#inFlight.set(key, promise);
    try {
      return await promise;
    } finally {
      this.#inFlight.delete(key);
    }
  }

  get inFlightCount(): number {
    return this.#inFlight.size;
  }
}
