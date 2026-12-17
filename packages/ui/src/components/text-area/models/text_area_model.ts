import { FormFieldModel, UnicodeTextHelper } from "@voloux/ui/core";

import { countTextWords } from "../utils/count_text_words.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

export class TextAreaModel extends FormFieldModel<string> {
  static resolveCounterTone(
    length: number,
    maxLength: number | undefined,
  ): "muted" | "warning" | "danger" {
    if (maxLength === undefined || maxLength <= 0) {
      return "muted";
    }
    const ratio = length / maxLength;
    if (ratio >= 1) {
      return "danger";
    }
    if (ratio >= 0.85) {
      return "warning";
    }
    return "muted";
  }

  static computeRows(value: string, baseRows: number, maxRows: number, autoGrow: boolean): number {
    if (!autoGrow) {
      return baseRows;
    }
    const lineCount = value.split("\n").length;
    return Math.min(maxRows, Math.max(baseRows, lineCount));
  }

  static formatCounterLabel(
    value: string,
    countMode: "characters" | "words" | "both",
    maxLength?: number,
  ): string {
    const charCount = UnicodeTextHelper.countGraphemes(value);
    const wordCount = countTextWords(value);
    const charPart =
      maxLength !== undefined
        ? `${String(charCount)}/${String(maxLength)}`
        : `${String(charCount)} chars`;
    const wordPart = `${String(wordCount)} ${wordCount === 1 ? "word" : "words"}`;
    if (countMode === "words") {
      return wordPart;
    }
    if (countMode === "both") {
      return `${wordPart} · ${charPart}`;
    }
    return charPart;
  }

  deriveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }
}
