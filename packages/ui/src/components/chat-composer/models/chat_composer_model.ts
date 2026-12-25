import { BaseModel } from "@voloux/ui/core";

import { chatComposerDefaults } from "../constants/chat_composer_defaults.js";
import { resolveComposerSuggestions } from "../utils/resolve_composer_suggestions.js";

import type { ChatComposerAttachment } from "../types/chat_composer_attachment.js";
import type { ChatComposerOptions } from "../types/chat_composer_options.js";
import type { ChatComposerState } from "../types/chat_composer_state.js";
import type { ChatComposerSuggestion } from "../types/chat_composer_suggestion.js";

export class ChatComposerModel extends BaseModel<ChatComposerState> {
  #controlledValue: string | undefined;
  #internalValue: string;
  #controlledRecording: boolean | undefined;
  #internalRecording: boolean;
  #attachments: readonly ChatComposerAttachment[];
  #mentions: readonly ChatComposerSuggestion[];
  #commands: readonly ChatComposerSuggestion[];
  #maxRows: number;
  #dismissedText: string | null = null;
  #highlightedIndex = 0;
  #lastSuggestions: readonly ChatComposerSuggestion[] = [];

  constructor(options?: ChatComposerOptions) {
    const resolved: ChatComposerOptions = options ?? {
      defaultValue: "",
      disabled: false,
      streaming: false,
      attachments: [],
      mentions: [],
      commands: [],
      defaultRecording: false,
      maxRows: chatComposerDefaults.maxRows,
      canReorderAttachments: false,
      reducedMotion: false,
      isRtl: false,
    };
    const initialValue = resolved.value ?? resolved.defaultValue;
    const initialRecording = resolved.recording ?? resolved.defaultRecording;
    const initialSuggestions = resolveComposerSuggestions({
      text: initialValue,
      mentions: resolved.mentions,
      commands: resolved.commands,
    });

    super(
      ChatComposerModel.#deriveState({
        currentValue: initialValue,
        isRecording: initialRecording,
        disabled: resolved.disabled,
        streaming: resolved.streaming,
        attachmentsCount: resolved.attachments.length,
        maxRows: resolved.maxRows,
        visibleSuggestions: initialSuggestions,
        lastSuggestions: initialSuggestions,
        highlightedIndex: 0,
        inputFocused: false,
        dragOverFiles: false,
        draggingAttachmentIdx: null,
        dropAttachmentIdx: null,
        voiceHoldActive: false,
        voiceSlideOffset: 0,
        canReorderAttachments: resolved.canReorderAttachments,
        reducedMotion: resolved.reducedMotion,
        isRtl: resolved.isRtl,
      }),
    );

    this.#controlledValue = resolved.value;
    this.#internalValue = resolved.defaultValue;
    this.#controlledRecording = resolved.recording;
    this.#internalRecording = resolved.defaultRecording;
    this.#attachments = resolved.attachments;
    this.#mentions = resolved.mentions;
    this.#commands = resolved.commands;
    this.#maxRows = Math.max(1, resolved.maxRows);
    this.#lastSuggestions = initialSuggestions;
  }

  static #computeRows(text: string, maxRows: number): number {
    const safeMax = Math.max(1, maxRows);
    const lines = text.split("\n");
    let estimated = 0;
    for (const line of lines) {
      estimated += Math.max(1, Math.ceil((line.length + 1) / 60));
    }
    return Math.min(safeMax, Math.max(1, estimated));
  }

  static #deriveState(input: {
    readonly currentValue: string;
    readonly isRecording: boolean;
    readonly disabled: boolean;
    readonly streaming: boolean;
    readonly attachmentsCount: number;
    readonly maxRows: number;
    readonly visibleSuggestions: readonly ChatComposerSuggestion[];
    readonly lastSuggestions: readonly ChatComposerSuggestion[];
    readonly highlightedIndex: number;
    readonly inputFocused: boolean;
    readonly dragOverFiles: boolean;
    readonly draggingAttachmentIdx: number | null;
    readonly dropAttachmentIdx: number | null;
    readonly voiceHoldActive: boolean;
    readonly voiceSlideOffset: number;
    readonly canReorderAttachments: boolean;
    readonly reducedMotion: boolean;
    readonly isRtl: boolean;
  }): ChatComposerState {
    const displaySuggestions =
      input.visibleSuggestions.length > 0 ? input.visibleSuggestions : input.lastSuggestions;
    const safeHighlightIndex =
      displaySuggestions.length > 0 ? input.highlightedIndex % displaySuggestions.length : 0;
    const canSend =
      !input.disabled && (input.currentValue.trim().length > 0 || input.attachmentsCount > 0);

    return {
      currentValue: input.currentValue,
      isRecording: input.isRecording,
      disabled: input.disabled,
      streaming: input.streaming,
      computedRows: ChatComposerModel.#computeRows(input.currentValue, input.maxRows),
      visibleSuggestions: input.visibleSuggestions,
      displaySuggestions,
      safeHighlightIndex,
      hasOpenSuggestions: input.visibleSuggestions.length > 0,
      inputFocused: input.inputFocused,
      dragOverFiles: input.dragOverFiles,
      draggingAttachmentIdx: input.draggingAttachmentIdx,
      dropAttachmentIdx: input.dropAttachmentIdx,
      voiceHoldActive: input.voiceHoldActive,
      voiceSlideOffset: input.voiceSlideOffset,
      canSend,
      canReorderAttachments: input.canReorderAttachments,
      reducedMotion: input.reducedMotion,
      isRtl: input.isRtl,
    };
  }

  getAttachments(): readonly ChatComposerAttachment[] {
    return this.#attachments;
  }

  syncOptions(options: ChatComposerOptions): void {
    const prev = this.getState();
    const prevAttachments = this.#attachments;
    const prevMentions = this.#mentions;
    const prevCommands = this.#commands;
    const prevMaxRows = this.#maxRows;

    this.#controlledValue = options.value;
    this.#controlledRecording = options.recording;
    this.#attachments = options.attachments;
    this.#mentions = options.mentions;
    this.#commands = options.commands;
    this.#maxRows = Math.max(1, options.maxRows);

    const currentValue = this.#controlledValue ?? this.#internalValue;
    const isRecording = this.#controlledRecording ?? this.#internalRecording;

    if (
      prev.currentValue === currentValue &&
      prev.isRecording === isRecording &&
      prev.disabled === options.disabled &&
      prev.streaming === options.streaming &&
      prevAttachments === options.attachments &&
      prevMentions === options.mentions &&
      prevCommands === options.commands &&
      prevMaxRows === this.#maxRows &&
      prev.canReorderAttachments === options.canReorderAttachments &&
      prev.reducedMotion === options.reducedMotion &&
      prev.isRtl === options.isRtl
    ) {
      return;
    }

    const activeSuggestions = resolveComposerSuggestions({
      text: currentValue,
      mentions: this.#mentions,
      commands: this.#commands,
    });
    const visibleSuggestions = this.#dismissedText === currentValue ? [] : activeSuggestions;
    if (visibleSuggestions.length > 0) {
      this.#lastSuggestions = visibleSuggestions;
    }

    this.syncStateSilent((current) =>
      ChatComposerModel.#deriveState({
        currentValue,
        isRecording,
        disabled: options.disabled,
        streaming: options.streaming,
        attachmentsCount: this.#attachments.length,
        maxRows: this.#maxRows,
        visibleSuggestions,
        lastSuggestions: this.#lastSuggestions,
        highlightedIndex: this.#highlightedIndex,
        inputFocused: current.inputFocused,
        dragOverFiles: current.dragOverFiles,
        draggingAttachmentIdx: current.draggingAttachmentIdx,
        dropAttachmentIdx: current.dropAttachmentIdx,
        voiceHoldActive: current.voiceHoldActive,
        voiceSlideOffset: current.voiceSlideOffset,
        canReorderAttachments: options.canReorderAttachments,
        reducedMotion: options.reducedMotion,
        isRtl: options.isRtl,
      }),
    );
  }

  updateText(next: string): void {
    this.#dismissedText = null;
    this.#highlightedIndex = 0;
    if (this.#controlledValue === undefined) {
      this.#internalValue = next;
    }
    this.#recomputeAndCommit();
  }

  clearUncontrolledText(): void {
    if (this.#controlledValue === undefined) {
      this.#internalValue = "";
      this.#dismissedText = null;
      this.#highlightedIndex = 0;
      this.#recomputeAndCommit();
    }
  }

  setRecording(next: boolean): void {
    if (this.#controlledRecording === undefined) {
      this.#internalRecording = next;
      this.#recomputeAndCommit();
    }
  }

  moveHighlight(delta: number): void {
    const count = this.getState().visibleSuggestions.length;
    if (count === 0) {
      return;
    }
    this.#highlightedIndex = (this.#highlightedIndex + delta + count) % count;
    this.#recomputeAndCommit();
  }

  setHighlight(index: number): void {
    if (this.#highlightedIndex !== index) {
      this.#highlightedIndex = index;
      this.#recomputeAndCommit();
    }
  }

  dismissSuggestions(): void {
    this.#dismissedText = this.getState().currentValue;
    this.#recomputeAndCommit();
  }

  setInputFocused(inputFocused: boolean): void {
    if (this.getState().inputFocused === inputFocused) {
      return;
    }
    this.#recomputeAndCommit({ inputFocused });
  }

  setDragOverFiles(dragOverFiles: boolean): void {
    if (this.getState().dragOverFiles === dragOverFiles) {
      return;
    }
    this.#recomputeAndCommit({ dragOverFiles });
  }

  setAttachmentDrag(draggingIdx: number | null, dropIdx: number | null): void {
    const prev = this.getState();
    if (prev.draggingAttachmentIdx === draggingIdx && prev.dropAttachmentIdx === dropIdx) {
      return;
    }
    this.#recomputeAndCommit({ draggingAttachmentIdx: draggingIdx, dropAttachmentIdx: dropIdx });
  }

  setVoiceHold(voiceHoldActive: boolean, voiceSlideOffset: number): void {
    const prev = this.getState();
    if (prev.voiceHoldActive === voiceHoldActive && prev.voiceSlideOffset === voiceSlideOffset) {
      return;
    }
    this.#recomputeAndCommit({ voiceHoldActive, voiceSlideOffset });
  }

  #recomputeAndCommit(patch?: Partial<ChatComposerState>): void {
    const currentValue = this.#controlledValue ?? this.#internalValue;
    const isRecording = this.#controlledRecording ?? this.#internalRecording;
    const activeSuggestions = resolveComposerSuggestions({
      text: currentValue,
      mentions: this.#mentions,
      commands: this.#commands,
    });
    const visibleSuggestions = this.#dismissedText === currentValue ? [] : activeSuggestions;
    if (visibleSuggestions.length > 0) {
      this.#lastSuggestions = visibleSuggestions;
    }

    this.updateState((prev) =>
      ChatComposerModel.#deriveState({
        currentValue,
        isRecording,
        disabled: prev.disabled,
        streaming: prev.streaming,
        attachmentsCount: this.#attachments.length,
        maxRows: this.#maxRows,
        visibleSuggestions,
        lastSuggestions: this.#lastSuggestions,
        highlightedIndex: this.#highlightedIndex,
        inputFocused: patch?.inputFocused ?? prev.inputFocused,
        dragOverFiles: patch?.dragOverFiles ?? prev.dragOverFiles,
        draggingAttachmentIdx:
          patch?.draggingAttachmentIdx !== undefined
            ? patch.draggingAttachmentIdx
            : prev.draggingAttachmentIdx,
        dropAttachmentIdx:
          patch?.dropAttachmentIdx !== undefined ? patch.dropAttachmentIdx : prev.dropAttachmentIdx,
        voiceHoldActive: patch?.voiceHoldActive ?? prev.voiceHoldActive,
        voiceSlideOffset: patch?.voiceSlideOffset ?? prev.voiceSlideOffset,
        canReorderAttachments: prev.canReorderAttachments,
        reducedMotion: prev.reducedMotion,
        isRtl: prev.isRtl,
      }),
    );
  }
}
