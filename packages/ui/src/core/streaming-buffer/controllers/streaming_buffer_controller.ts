import { BaseController } from "../../mvc/index.js";
import { StreamingBufferModel } from "../models/streaming_buffer_model.js";

import type { StreamingBufferOptions } from "../types/streaming_buffer_options.js";
import type { StreamingBufferState } from "../types/streaming_buffer_state.js";

export class StreamingBufferController extends BaseController<
  StreamingBufferState,
  StreamingBufferModel
> {
  constructor(modelOrOptions?: StreamingBufferModel | StreamingBufferOptions) {
    super(
      modelOrOptions instanceof StreamingBufferModel
        ? modelOrOptions
        : new StreamingBufferModel(modelOrOptions),
    );
  }

  append(chunk: string): void {
    this.model.append(chunk);
  }

  flush(maxChars?: number): string {
    return this.model.flush(maxChars);
  }

  flushAll(): string {
    return this.model.flushAll();
  }

  getCommitted(): string {
    return this.model.getCommitted();
  }

  getPendingLength(): number {
    return this.model.getPendingLength();
  }

  isComplete(): boolean {
    return this.model.isComplete();
  }

  markComplete(): void {
    this.model.markComplete();
  }

  reset(): void {
    this.model.reset();
  }
}
