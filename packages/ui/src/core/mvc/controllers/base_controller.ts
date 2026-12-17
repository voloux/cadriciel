import type { BaseModel } from "../models/base_model.js";

export abstract class BaseController<TState, TModel extends BaseModel<TState> = BaseModel<TState>> {
  protected readonly model: TModel;
  readonly #disposables: Array<() => void> = [];
  #mounted = false;

  constructor(model: TModel) {
    this.model = model;
  }

  getState(): Readonly<TState> {
    return this.model.getState();
  }

  subscribe(listener: () => void): () => void {
    return this.model.subscribe(listener);
  }

  runSilent<TResult>(fn: () => TResult): TResult {
    return this.model.runSilent(fn);
  }

  mount(): void {
    if (this.#mounted) {
      return;
    }
    this.#mounted = true;
    this.onMount();
  }

  unmount(): void {
    if (!this.#mounted) {
      return;
    }
    this.#mounted = false;
    this.onUnmount();
    this.#runDisposables();
  }

  dispose(): void {
    this.unmount();
    this.#runDisposables();
  }

  protected onMount(): void {
    // Subclasses override to attach listeners or timers on mount.
  }

  protected onUnmount(): void {
    // Subclasses override to detach listeners or timers on unmount.
  }

  protected registerDisposable(cleanup: () => void): void {
    this.#disposables.push(cleanup);
  }

  #runDisposables(): void {
    while (this.#disposables.length > 0) {
      const fn = this.#disposables.pop();
      fn?.();
    }
  }
}
