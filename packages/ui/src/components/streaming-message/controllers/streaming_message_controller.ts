import { StreamingBufferController } from "@voloux/ui/core";

import { StreamingMessageModel } from "../models/streaming_message_model.js";

import type { StreamingFeedback } from "../types/streaming_feedback.js";
import type { StreamingMessageOptions } from "../types/streaming_message_options.js";
import type { StreamingMessageState } from "../types/streaming_message_state.js";

export class StreamingMessageController extends StreamingBufferController {
  readonly #messageModel: StreamingMessageModel;

  constructor(modelOrOptions?: StreamingMessageModel | StreamingMessageOptions) {
    const model =
      modelOrOptions instanceof StreamingMessageModel
        ? modelOrOptions
        : new StreamingMessageModel(modelOrOptions);
    super(model);
    this.#messageModel = model;
  }

  override getState(): Readonly<StreamingMessageState> {
    return this.#messageModel.getState();
  }

  syncOptions(options: StreamingMessageOptions): void {
    this.#messageModel.syncOptions(options);
  }

  toggleReasoning(): void {
    this.#messageModel.toggleReasoningExpanded();
  }

  copyContent(copy: (value: string) => Promise<boolean>, onCopy?: (content: string) => void): void {
    const renderedContent = this.getState().committed;
    const runCopy = async (): Promise<void> => {
      const didCopy = await copy(renderedContent);
      if (didCopy) {
        onCopy?.(renderedContent);
      }
    };
    void runCopy();
  }

  submitFeedback(
    feedback: StreamingFeedback,
    onFeedback?: (feedback: StreamingFeedback) => void,
  ): void {
    this.#messageModel.setSelectedFeedback(feedback);
    onFeedback?.(feedback);
  }

  setHoveredAction(action: string | null): void {
    this.#messageModel.setHoveredAction(action);
  }

  setFocusedAction(action: string | null): void {
    this.#messageModel.setFocusedAction(action);
  }
}
