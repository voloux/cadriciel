import { BaseModel } from "../../mvc/index.js";

import type { StreamingBufferOptions } from "../types/streaming_buffer_options.js";
import type { StreamingBufferState } from "../types/streaming_buffer_state.js";

export class StreamingBufferModel extends BaseModel<StreamingBufferState> {
  static readonly HIGH_SURROGATE_MIN = 55_296;
  static readonly HIGH_SURROGATE_MAX = 56_319;

  readonly #defaultFlushSize: number;
  #committed = "";
  #pending = "";
  #complete = false;

  constructor(options?: StreamingBufferOptions) {
    super({ committed: "", pendingLength: 0, complete: false });
    this.#defaultFlushSize = Math.max(1, Math.floor(options?.defaultFlushSize ?? 16));
  }

  append(chunk: string): void {
    if (chunk.length > 0) {
      this.#pending += chunk;
      this.#commit();
    }
  }

  flush(maxChars?: number): string {
    const count = Math.max(1, Math.floor(maxChars ?? this.#defaultFlushSize));
    if (this.#pending.length === 0) {
      return this.#committed;
    }
    let take = Math.min(this.#pending.length, count);
    const lastUnit = this.#pending.charCodeAt(take - 1);
    if (
      take < this.#pending.length &&
      lastUnit >= StreamingBufferModel.HIGH_SURROGATE_MIN &&
      lastUnit <= StreamingBufferModel.HIGH_SURROGATE_MAX
    ) {
      take += 1;
    }
    this.#committed += this.#pending.slice(0, take);
    this.#pending = this.#pending.slice(take);
    this.#commit();
    return this.#committed;
  }

  flushAll(): string {
    if (this.#pending.length > 0) {
      this.#committed += this.#pending;
      this.#pending = "";
      this.#commit();
    }
    return this.#committed;
  }

  getCommitted(): string {
    return this.#committed;
  }

  getPendingLength(): number {
    return this.#pending.length;
  }

  isComplete(): boolean {
    return this.#complete;
  }

  markComplete(): void {
    this.#complete = true;
    this.#commit();
  }

  override reset(nextInitialState?: StreamingBufferState): void {
    if (nextInitialState !== undefined) {
      this.#committed = nextInitialState.committed;
      this.#pending = "";
      this.#complete = nextInitialState.complete;
      super.reset(nextInitialState);
      return;
    }
    this.#committed = "";
    this.#pending = "";
    this.#complete = false;
    this.#commit();
  }

  #commit(): void {
    this.setState({
      committed: this.#committed,
      pendingLength: this.#pending.length,
      complete: this.#complete,
    });
  }
}
