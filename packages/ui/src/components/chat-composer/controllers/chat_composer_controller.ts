import { BaseController } from "@voloux/ui/core";

import { ReleaseClickController } from "../../../shared/index.js";
import { chatComposerDefaults } from "../constants/chat_composer_defaults.js";
import { ChatComposerModel } from "../models/chat_composer_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { ReleasedPointer } from "../../../shared/index.js";
import type { ChatComposerOptions } from "../types/chat_composer_options.js";
import type { ChatComposerState } from "../types/chat_composer_state.js";
import type { ChatComposerSuggestion } from "../types/chat_composer_suggestion.js";

export class ChatComposerController extends BaseController<ChatComposerState, ChatComposerModel> {
  /** The click at the end of a hold must not record again. */
  readonly #releaseClick = new ReleaseClickController();
  #voiceHoldActive = false;
  #voicePointer: ReleasedPointer = {};
  #voiceStartX = 0;

  constructor(modelOrOptions?: ChatComposerModel | ChatComposerOptions) {
    super(
      modelOrOptions instanceof ChatComposerModel
        ? modelOrOptions
        : new ChatComposerModel(modelOrOptions),
    );
  }

  static isComposingKeyEvent(event: object): boolean {
    if ("isComposing" in event && event.isComposing === true) {
      return true;
    }
    return "keyCode" in event && event.keyCode === 229;
  }

  static #isDomEventTargetLike(
    node: unknown,
  ): node is {
    readonly addEventListener: (type: string, listener: (event: unknown) => void) => void;
    readonly removeEventListener: (type: string, listener: (event: unknown) => void) => void;
  } {
    return (
      typeof node === "object" &&
      node !== null &&
      "addEventListener" in node &&
      typeof node.addEventListener === "function" &&
      "removeEventListener" in node &&
      typeof node.removeEventListener === "function"
    );
  }

  static #extractFilesFromTransfer(transfer: unknown): readonly File[] {
    if (typeof transfer !== "object" || transfer === null || !("files" in transfer)) {
      return [];
    }
    const list = transfer.files;
    if (typeof list !== "object" || list === null || !("length" in list)) {
      return [];
    }
    const len = typeof list.length === "number" ? list.length : 0;
    const files: File[] = [];
    for (let i = 0; i < len; i += 1) {
      const candidate: unknown = Reflect.get(list, i);
      if (typeof File !== "undefined" && candidate instanceof File) {
        files.push(candidate);
      }
    }
    return files;
  }

  static #preventDefaultIfPossible(event: unknown): void {
    if (
      typeof event === "object" &&
      event !== null &&
      "preventDefault" in event &&
      typeof event.preventDefault === "function"
    ) {
      Reflect.apply(event.preventDefault, event, []);
    }
  }

  syncOptions(options: ChatComposerOptions): void {
    this.model.syncOptions(options);
  }

  attachFileDropListeners(
    node: unknown,
    callbacks: {
      readonly onFilesAdded?: ((files: readonly File[]) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): (() => void) | undefined {
    const { onFilesAdded, onHaptic } = callbacks;
    if (
      !ChatComposerController.#isDomEventTargetLike(node) ||
      onFilesAdded === undefined ||
      this.getState().disabled
    ) {
      return undefined;
    }
    const handleDragOver = (event: unknown): void => {
      ChatComposerController.#preventDefaultIfPossible(event);
      this.model.setDragOverFiles(true);
    };
    const handleDragLeave = (): void => {
      this.model.setDragOverFiles(false);
    };
    const handleDrop = (event: unknown): void => {
      ChatComposerController.#preventDefaultIfPossible(event);
      this.model.setDragOverFiles(false);
      if (typeof event === "object" && event !== null && "dataTransfer" in event) {
        const files = ChatComposerController.#extractFilesFromTransfer(event.dataTransfer);
        if (files.length > 0) {
          onHaptic?.("selection");
          onFilesAdded(files);
        }
      }
    };
    const handlePaste = (event: unknown): void => {
      if (typeof event === "object" && event !== null && "clipboardData" in event) {
        const files = ChatComposerController.#extractFilesFromTransfer(event.clipboardData);
        if (files.length > 0) {
          onHaptic?.("selection");
          onFilesAdded(files);
        }
      }
    };
    node.addEventListener("dragover", handleDragOver);
    node.addEventListener("dragleave", handleDragLeave);
    node.addEventListener("drop", handleDrop);
    node.addEventListener("paste", handlePaste);
    return (): void => {
      node.removeEventListener("dragover", handleDragOver);
      node.removeEventListener("dragleave", handleDragLeave);
      node.removeEventListener("drop", handleDrop);
      node.removeEventListener("paste", handlePaste);
    };
  }

  updateValue(next: string, onChange?: (value: string) => void): void {
    this.model.updateText(next);
    onChange?.(next);
  }

  handleSend(onSend?: (value: string) => void): void {
    const state = this.getState();
    if (state.disabled || state.streaming) {
      return;
    }
    const trimmed = state.currentValue.trim();
    if (trimmed.length === 0 && this.model.getAttachments().length === 0) {
      return;
    }
    onSend?.(state.currentValue);
    this.model.clearUncontrolledText();
  }

  handleSendOrStop(callbacks: {
    readonly onSend?: ((value: string) => void) | undefined;
    readonly onStop?: (() => void) | undefined;
  }): void {
    const state = this.getState();
    if (state.disabled) {
      return;
    }
    if (state.streaming) {
      callbacks.onStop?.();
      return;
    }
    this.handleSend(callbacks.onSend);
  }

  handleSelectSuggestion(
    suggestion: ChatComposerSuggestion,
    callbacks: {
      readonly onChange?: ((value: string) => void) | undefined;
      readonly onSelectSuggestion?: ((s: ChatComposerSuggestion) => void) | undefined;
    },
  ): void {
    const replaced = this.getState().currentValue.replace(
      /(^|\s)([@/])([\w-]*)$/,
      `$1${suggestion.trigger}${suggestion.label} `,
    );
    this.updateValue(replaced, callbacks.onChange);
    callbacks.onSelectSuggestion?.(suggestion);
  }

  dismissSuggestions(): void {
    this.model.dismissSuggestions();
  }

  handleSuggestionHover(index: number): void {
    this.model.setHighlight(index);
  }

  handleInputKeyDown(
    event: {
      readonly key: string;
      readonly shiftKey?: boolean | undefined;
      readonly preventDefault: () => void;
    },
    callbacks: {
      readonly onChange?: ((value: string) => void) | undefined;
      readonly onSend?: ((value: string) => void) | undefined;
      readonly onSelectSuggestion?: ((s: ChatComposerSuggestion) => void) | undefined;
    },
  ): void {
    if (ChatComposerController.isComposingKeyEvent(event)) {
      return;
    }
    const state = this.getState();
    if (state.visibleSuggestions.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        this.model.moveHighlight(1);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        this.model.moveHighlight(-1);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        this.dismissSuggestions();
        return;
      }
      if (event.key === "Tab") {
        this.dismissSuggestions();
        return;
      }
      if (event.key === "Enter" && event.shiftKey !== true) {
        event.preventDefault();
        const selected = state.visibleSuggestions[state.safeHighlightIndex];
        if (selected !== undefined) {
          this.handleSelectSuggestion(selected, callbacks);
        }
        return;
      }
    }
    if (event.key === "Enter" && event.shiftKey !== true) {
      event.preventDefault();
      if (!state.streaming) {
        this.handleSend(callbacks.onSend);
      }
    }
  }

  /** Call for each press of the voice button, also with the keyboard. */
  beginVoicePress({ currentTarget, pointerId, pointerType }: ReleasedPointer = {}): void {
    if (!this.#voiceHoldActive) {
      this.#releaseClick.end();
      this.#voicePointer = { currentTarget, pointerId, pointerType };
    }
  }

  startVoiceHold(clientX: number, onRecordingChange?: (recording: boolean) => void): void {
    this.#voiceHoldActive = true;
    this.#voiceStartX = clientX;
    this.#releaseClick.expectAfterRelease(this.#voicePointer);
    this.model.setVoiceHold(true, 0);
    this.model.setRecording(true);
    onRecordingChange?.(true);
  }

  moveVoiceHold(
    clientX: number,
    callbacks: {
      readonly onRecordingChange?: ((recording: boolean) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (!this.#voiceHoldActive) {
      return;
    }
    const rawDx = clientX - this.#voiceStartX;
    const signedDx = this.getState().isRtl ? -rawDx : rawDx;
    if (signedDx <= -chatComposerDefaults.voiceCancelThresholdPx) {
      this.#voiceHoldActive = false;
      this.model.setVoiceHold(false, 0);
      callbacks.onHaptic?.("warningError");
      this.model.setRecording(false);
      callbacks.onRecordingChange?.(false);
    } else if (signedDx < 0) {
      this.model.setVoiceHold(true, Math.round(signedDx));
    }
  }

  endVoiceHold(
    cancelled: boolean,
    callbacks: {
      readonly onRecordingChange?: ((recording: boolean) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (!this.#voiceHoldActive) {
      return;
    }
    this.#voiceHoldActive = false;
    this.model.setVoiceHold(false, 0);
    if (cancelled) {
      callbacks.onHaptic?.("warningError");
    }
    this.model.setRecording(false);
    callbacks.onRecordingChange?.(false);
  }

  toggleRecording(
    onRecordingChange?: (recording: boolean) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    const state = this.getState();
    if (state.disabled) {
      return;
    }
    if (this.#releaseClick.consumeClick()) {
      return;
    }
    onHaptic?.("impactMedium");
    const next = !state.isRecording;
    this.model.setRecording(next);
    onRecordingChange?.(next);
  }

  startAttachmentDrag(idx: number, onHaptic?: (event: HapticEvent) => void): void {
    this.model.setAttachmentDrag(idx, idx);
    onHaptic?.("dragStart");
  }

  hoverAttachmentDrop(idx: number): void {
    const draggingIdx = this.getState().draggingAttachmentIdx;
    if (draggingIdx !== null) {
      this.model.setAttachmentDrag(draggingIdx, idx);
    }
  }

  commitAttachmentReorder(
    fromIndex: number,
    toIndex: number,
    onReorderAttachments?: (ids: readonly string[]) => void,
    onHaptic?: (event: HapticEvent) => void,
  ): void {
    this.model.setAttachmentDrag(null, null);
    const attachments = this.model.getAttachments();
    if (
      onReorderAttachments === undefined ||
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= attachments.length ||
      toIndex >= attachments.length
    ) {
      return;
    }
    const nextIds = attachments.map((item) => item.id);
    const [moved] = nextIds.splice(fromIndex, 1);
    if (moved !== undefined) {
      nextIds.splice(toIndex, 0, moved);
      onHaptic?.("snap");
      onReorderAttachments(nextIds);
    }
  }

  cancelAttachmentDrag(): void {
    this.model.setAttachmentDrag(null, null);
  }

  setInputFocused(focused: boolean): void {
    this.model.setInputFocused(focused);
  }

  protected override onUnmount(): void {
    this.#releaseClick.end();
  }
}
