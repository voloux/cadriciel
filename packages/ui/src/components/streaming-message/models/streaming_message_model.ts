import { StreamingBufferModel } from "@voloux/ui/core";

import type { StreamingFeedback } from "../types/streaming_feedback.js";
import type { StreamingMessageOptions } from "../types/streaming_message_options.js";
import type { StreamingMessageState } from "../types/streaming_message_state.js";

export class StreamingMessageModel extends StreamingBufferModel {
  #messageState: StreamingMessageState;
  #lastContent = "";
  #lastFlushSize = 32;

  constructor(options?: StreamingMessageOptions) {
    const resolved: StreamingMessageOptions = options ?? {
      content: "",
      streaming: false,
      defaultReasoningExpanded: false,
      flushSize: 32,
      reducedMotion: false,
    };
    super({ defaultFlushSize: resolved.flushSize });
    this.#lastFlushSize = resolved.flushSize;
    this.#lastContent = resolved.content;
    const committed = StreamingMessageModel.#materializeBuffer(
      resolved.content,
      resolved.flushSize,
      resolved.streaming,
    );
    this.#messageState = {
      committed,
      pendingLength: 0,
      complete: !resolved.streaming,
      streaming: resolved.streaming,
      reasoningExpanded: resolved.defaultReasoningExpanded,
      selectedFeedback: null,
      hoveredAction: null,
      focusedAction: null,
      reducedMotion: resolved.reducedMotion,
    };
    this.syncStateSilent(() => this.#messageState);
  }

  static #materializeBuffer(content: string, flushSize: number, streaming: boolean): string {
    const buffer = new StreamingBufferModel({ defaultFlushSize: flushSize });
    buffer.append(content);
    if (!streaming) {
      buffer.markComplete();
    }
    return buffer.flushAll();
  }

  override getState(): Readonly<StreamingMessageState> {
    return this.#messageState;
  }

  syncOptions(options: StreamingMessageOptions): void {
    const prev = this.#messageState;
    const bufferChanged =
      this.#lastContent !== options.content ||
      this.#lastFlushSize !== options.flushSize ||
      prev.streaming !== options.streaming;

    if (!bufferChanged && prev.reducedMotion === options.reducedMotion) {
      return;
    }

    this.#lastContent = options.content;
    this.#lastFlushSize = options.flushSize;
    const committed = bufferChanged
      ? StreamingMessageModel.#materializeBuffer(
          options.content,
          options.flushSize,
          options.streaming,
        )
      : prev.committed;

    const next: StreamingMessageState = {
      ...prev,
      committed,
      pendingLength: 0,
      complete: !options.streaming,
      streaming: options.streaming,
      reducedMotion: options.reducedMotion,
    };
    this.#messageState = next;
    this.syncStateSilent(() => next);
  }

  toggleReasoningExpanded(): void {
    this.#commitPatch({ reasoningExpanded: !this.#messageState.reasoningExpanded });
  }

  setSelectedFeedback(selectedFeedback: StreamingFeedback | null): void {
    if (this.#messageState.selectedFeedback === selectedFeedback) {
      return;
    }
    this.#commitPatch({ selectedFeedback });
  }

  setHoveredAction(hoveredAction: string | null): void {
    if (this.#messageState.hoveredAction === hoveredAction) {
      return;
    }
    this.#commitPatch({ hoveredAction });
  }

  setFocusedAction(focusedAction: string | null): void {
    if (this.#messageState.focusedAction === focusedAction) {
      return;
    }
    this.#commitPatch({ focusedAction });
  }

  #commitPatch(patch: Partial<StreamingMessageState>): void {
    const next: StreamingMessageState = { ...this.#messageState, ...patch };
    this.#messageState = next;
    this.setState(next);
  }
}
